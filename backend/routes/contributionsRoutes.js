import { Router } from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import ContributionsModel from '../models/contributionModel.js';
import { sendEmail, escapeHtml, ADMIN_ALERT_EMAIL } from '../utils/email.js';
import { authMiddleware, adminOnly } from '../middleware/authMiddleWare.js';
import { publicFormLimiter } from '../middleware/rateLimiter.js';
import {
  CONTRIBUTION_TYPES,
  mimeFilter,
  safeFilename,
  verifyUploadedFile,
  resolveUploadPath,
} from '../utils/uploads.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const UPLOADS_ROOT = path.join(__dirname, '../uploads');

const router = Router();

// File upload config: random stored names, allow-listed types, content checked after upload.
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const dir = path.join(UPLOADS_ROOT, 'contributions');
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: safeFilename('contribution'),
});

const upload = multer({
  storage,
  limits: { fileSize: 50 * 1024 * 1024, files: 1, fields: 10 },
  fileFilter: mimeFilter(CONTRIBUTION_TYPES),
});

const EMAIL_RE = /^[^\s@<>"']+@[^\s@<>"']+\.[^\s@<>"']+$/;
const clip = (value, max) => String(value ?? '').trim().slice(0, max);
const isEmail = (value) => typeof value === 'string' && value.length <= 254 && EMAIL_RE.test(value.trim());

// Stored file names (from the browser) are only kept as text, cleaned of path parts.
const displayName = (name) => clip(path.basename(String(name || '')).replace(/[^\w.\- ]/g, '_'), 200);

const removeUploaded = (file) => {
  if (file?.path) fs.rm(file.path, { force: true }, () => {});
};

// Helper to save contribution to DB
const saveContribution = async (req, res, type) => {
  const file = req.file;
  try {
    const contributor_name = clip(req.body.contributor_name, 120);
    const contributor_email = clip(req.body.contributor_email, 254).toLowerCase();
    const description = clip(req.body.description, 5000);
    const title = clip(req.body.title, 200);

    if (!contributor_name || !contributor_email || !description) {
      removeUploaded(file);
      return res.status(400).json({ error: 'Name, email, and description are required' });
    }
    if (!isEmail(contributor_email)) {
      removeUploaded(file);
      return res.status(400).json({ error: 'Enter a valid email address' });
    }

    const data = {
      contributor_name,
      contributor_email,
      type,
      description,
      title: title || `${type} contribution`,
      status: 'pending',
    };

    if (file) {
      data.file_url = `/uploads/contributions/${file.filename}`;
      data.file_name = displayName(file.originalname);
      data.file_size = file.size;
      data.mime_type = file.mimetype;
    }

    const contribution = await ContributionsModel.create(data);

    // Notify admin (fire-and-forget). Everything from the form is escaped.
    if (ADMIN_ALERT_EMAIL) {
      const e = escapeHtml;
      sendEmail({
        to: ADMIN_ALERT_EMAIL,
        subject: `New ${type} contribution, Umuco Core`,
        text: `New contribution submitted.\n\nType: ${type}\nTitle: ${data.title}\nFrom: ${contributor_name} <${contributor_email}>\nDescription: ${description}\n${file ? `File: ${data.file_name} (${(file.size / 1024).toFixed(1)} KB)` : ''}`,
        html: `
<div style="background:#f4f4f4;padding:40px 0;font-family:Arial,sans-serif;">
  <div style="max-width:480px;margin:0 auto;background:#fff;border-radius:12px;padding:28px 26px;border:1px solid #eaeaea;border-left:4px solid #c46a4b;">
    <h2 style="font-size:17px;color:#111;margin:0 0 14px;">New contribution: ${e(type)}</h2>
    <table style="width:100%;font-size:13px;color:#444;border-collapse:collapse;">
      <tr><td style="padding:6px 0;width:110px;color:#888;font-weight:600;">Type</td><td>${e(type)}</td></tr>
      <tr><td style="padding:6px 0;color:#888;font-weight:600;">Title</td><td>${e(data.title)}</td></tr>
      <tr><td style="padding:6px 0;color:#888;font-weight:600;">Contributor</td><td>${e(contributor_name)}</td></tr>
      <tr><td style="padding:6px 0;color:#888;font-weight:600;">Email</td><td>${e(contributor_email)}</td></tr>
      <tr><td style="padding:6px 0;color:#888;font-weight:600;">Description</td><td>${e(description)}</td></tr>
      ${file ? `<tr><td style="padding:6px 0;color:#888;font-weight:600;">File</td><td>${e(data.file_name)} (${(file.size / 1024).toFixed(1)} KB)</td></tr>` : ''}
    </table>
    <p style="font-size:12px;color:#aaa;margin-top:20px;border-top:1px solid #eee;padding-top:10px;">Review it in the admin dashboard, Review Queue</p>
  </div>
</div>`,
      }).catch(err => console.error('Admin contribution alert failed:', err.message));
    }

    res.status(201).json({ success: true, contribution: { id: contribution.id, type: contribution.type, status: contribution.status } });
  } catch (err) {
    removeUploaded(file);
    console.error('Save contribution failed:', err.message);
    res.status(500).json({ error: 'Failed to save contribution' });
  }
};

// ─── GET /api/contributions ──────────────────────────────────────────────────
// Contains contributors' names and emails: administrators only.
router.get('/', authMiddleware, adminOnly, async (req, res) => {
  try {
    const items = await ContributionsModel.getAll();
    const stats = await ContributionsModel.getStats();
    res.json({ items, stats, total: stats.total });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch contributions' });
  }
});

// ─── GET /api/contributions/my-stats ─────────────────────────────────────────
// Aggregate numbers only, no personal data.
router.get('/my-stats', async (req, res) => {
  try {
    const stats = await ContributionsModel.getStats();
    res.json({
      storiesRecorded: stats.total,
      itemsVerified: stats.verified,
      communityReach: stats.total * 12,
      championStatus: 'Gold',
      pipeline: []
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch stats' });
  }
});

const uploadRoute = (type) => [
  publicFormLimiter,
  upload.single('file'),
  verifyUploadedFile,
  (req, res) => saveContribution(req, res, type),
];

// ─── POST /api/contributions/upload-audio | upload-video | capture-photo | oral-history
router.post('/upload-audio', ...uploadRoute('audio'));
router.post('/upload-video', ...uploadRoute('video'));
router.post('/capture-photo', ...uploadRoute('photo'));
router.post('/oral-history', ...uploadRoute('oral_history'));

// ─── POST /api/contributions/subscribe ───────────────────────────────────────
router.post('/subscribe', publicFormLimiter, async (req, res) => {
  try {
    const contributor_email = clip(req.body.contributor_email, 254).toLowerCase();
    if (!isEmail(contributor_email)) {
      return res.status(400).json({ error: 'Valid email is required' });
    }
    const contributor_name = clip(req.body.contributor_name, 120) || contributor_email.split('@')[0];

    // Check if email is already subscribed
    const alreadySubscribed = await ContributionsModel.checkSubscription(contributor_email);
    if (alreadySubscribed) {
      return res.status(409).json({
        error: 'already_subscribed',
        message: 'You have already subscribed to our newsletter!'
      });
    }

    const data = {
      contributor_email,
      contributor_name,
      type: 'subscription',
      title: 'Newsletter Subscription',
      description: 'User subscribed to newsletter',
      status: 'active',
    };

    await ContributionsModel.create(data);
    const e = escapeHtml;

    // Notify admin of new subscriber (fire-and-forget)
    if (ADMIN_ALERT_EMAIL) {
      sendEmail({
        to: ADMIN_ALERT_EMAIL,
        subject: 'New newsletter subscriber, Umuco Core',
        text: `New subscriber!\n\nName: ${contributor_name}\nEmail: ${contributor_email}\nTime: ${new Date().toUTCString()}`,
        html: `
<div style="background:#f4f4f4;padding:40px 0;font-family:Arial,sans-serif;">
  <div style="max-width:480px;margin:0 auto;background:#fff;border-radius:12px;padding:28px 26px;border:1px solid #eaeaea;border-left:4px solid #4b8bc4;">
    <h2 style="font-size:17px;color:#111;margin:0 0 14px;">New newsletter subscriber</h2>
    <table style="width:100%;font-size:13px;color:#444;border-collapse:collapse;">
      <tr><td style="padding:6px 0;width:80px;color:#888;font-weight:600;">Name</td><td>${e(contributor_name)}</td></tr>
      <tr><td style="padding:6px 0;color:#888;font-weight:600;">Email</td><td>${e(contributor_email)}</td></tr>
      <tr><td style="padding:6px 0;color:#888;font-weight:600;">Time</td><td>${new Date().toUTCString()}</td></tr>
    </table>
    <p style="font-size:12px;color:#aaa;margin-top:20px;border-top:1px solid #eee;padding-top:10px;">Umuco Core, subscriber notification</p>
  </div>
</div>`,
      }).catch(err => console.error('Admin subscriber alert failed:', err.message));
    }

    // Confirmation email to the subscriber. The name typed in the form is escaped so
    // the form cannot be used to send arbitrary HTML to someone else's inbox.
    sendEmail({
      to: contributor_email,
      subject: 'Welcome to the Umuco Core newsletter',
      text: `Hi ${contributor_name},\n\nThank you for subscribing to the Umuco Core newsletter!\n\nWe're excited to keep you updated with the latest news, events, and cultural insights from Rwanda.\n\nBest regards,\nThe Umuco Core Team`,
      html: `
<div style="background:#f4f4f4; padding:40px 0; font-family: Arial, sans-serif;">
  <div style="max-width:600px; margin:0 auto; background:#ffffff; border-radius:12px; padding:32px 28px; border:1px solid #eaeaea;">
    <div style="text-align:center; margin-bottom:24px;">
      <h1 style="font-size:26px; color:#8D493A; margin:0; font-family: Georgia, serif;">Umuco Core</h1>
      <p style="font-size:13px; color:#888; margin-top:8px;">Rwanda Cultural Archive</p>
    </div>
    <h2 style="font-size:20px; color:#111; margin-bottom:16px; text-align:center;">Welcome to our newsletter</h2>
    <p style="font-size:14px; color:#444; margin-bottom:12px; line-height:1.6;">Hi ${e(contributor_name)},</p>
    <p style="font-size:14px; color:#444; margin-bottom:12px; line-height:1.6;">
      Thank you for subscribing to the <strong>Umuco Core</strong> newsletter!
    </p>
    <p style="font-size:14px; color:#444; margin-bottom:20px; line-height:1.6;">
      We're excited to keep you updated with the latest news, events, and cultural insights from Rwanda.
      You'll receive updates about:
    </p>
    <ul style="font-size:14px; color:#444; margin-bottom:20px; padding-left:20px; line-height:1.8;">
      <li>New cultural content and stories</li>
      <li>Upcoming events and celebrations</li>
      <li>Community contributions and features</li>
      <li>Virtual museum exhibitions</li>
    </ul>
    <p style="font-size:14px; color:#444; margin-bottom:24px; line-height:1.6;">
      Best regards,<br/>
      <strong>The Umuco Core Team</strong>
    </p>
    <div style="border-top:1px solid #eee; padding-top:16px; text-align:center;">
      <p style="font-size:11px; color:#aaa; margin:0;">
        Umuco Core, Rwanda Cultural Archive<br/>
        Preserving heritage, inspiring future generations.
      </p>
    </div>
  </div>
</div>`,
    }).catch(err => {
      console.error('Failed to send subscription confirmation email:', err.message);
    });

    res.status(201).json({ success: true });
  } catch (err) {
    console.error('Subscription failed:', err.message);
    res.status(500).json({ error: 'Failed to save subscription' });
  }
});

// ─── POST /api/contributions/report ──────────────────────────────────────────
router.post('/report', publicFormLimiter, async (req, res) => {
  try {
    const item_type = clip(req.body.item_type, 50);
    const item_id = clip(req.body.item_id, 100);

    if (!item_type || !item_id) {
      return res.status(400).json({ error: 'itemType and itemId are required' });
    }
    const reporterEmail = clip(req.body.contributor_email, 254);

    const data = {
      type: 'report',
      item_type,
      item_id,
      title: clip(req.body.title, 200) || 'User Report',
      description: clip(req.body.description, 2000),
      contributor_name: clip(req.body.contributor_name, 120) || 'Anonymous',
      contributor_email: isEmail(reporterEmail) ? reporterEmail.toLowerCase() : 'anonymous@system',
      status: 'active',
    };

    await ContributionsModel.create(data);

    // Notify admin of new report (fire-and-forget)
    if (ADMIN_ALERT_EMAIL) {
      const e = escapeHtml;
      sendEmail({
        to: ADMIN_ALERT_EMAIL,
        subject: 'New content report, Umuco Core',
        text: `A user submitted a content report.\n\nItem type: ${item_type}\nItem ID: ${item_id}\nTitle: ${data.title}\nDescription: ${data.description || 'N/A'}\nReported by: ${data.contributor_name} <${data.contributor_email}>\nTime: ${new Date().toUTCString()}`,
        html: `
<div style="background:#f4f4f4;padding:40px 0;font-family:Arial,sans-serif;">
  <div style="max-width:480px;margin:0 auto;background:#fff;border-radius:12px;padding:28px 26px;border:1px solid #eaeaea;border-left:4px solid #e05050;">
    <h2 style="font-size:17px;color:#111;margin:0 0 14px;">Content flagged for review</h2>
    <table style="width:100%;font-size:13px;color:#444;border-collapse:collapse;">
      <tr><td style="padding:6px 0;width:110px;color:#888;font-weight:600;">Item type</td><td>${e(item_type)}</td></tr>
      <tr><td style="padding:6px 0;color:#888;font-weight:600;">Item ID</td><td>${e(item_id)}</td></tr>
      <tr><td style="padding:6px 0;color:#888;font-weight:600;">Title</td><td>${e(data.title)}</td></tr>
      <tr><td style="padding:6px 0;color:#888;font-weight:600;">Reason</td><td>${e(data.description || 'No reason given')}</td></tr>
      <tr><td style="padding:6px 0;color:#888;font-weight:600;">Reported by</td><td>${e(data.contributor_name)}</td></tr>
      <tr><td style="padding:6px 0;color:#888;font-weight:600;">Reporter email</td><td>${e(data.contributor_email)}</td></tr>
      <tr><td style="padding:6px 0;color:#888;font-weight:600;">Time</td><td>${new Date().toUTCString()}</td></tr>
    </table>
    <p style="font-size:12px;color:#aaa;margin-top:20px;border-top:1px solid #eee;padding-top:10px;">Review it in the admin dashboard, Review Queue</p>
  </div>
</div>`,
      }).catch(err => console.error('Admin report alert failed:', err.message));
    }

    res.status(201).json({ success: true });
  } catch (err) {
    console.error('Report failed:', err.message);
    res.status(500).json({ error: 'Failed to save report' });
  }
});

// ─── DELETE /api/contributions/:id ───────────────────────────────────────────
// Administrators only. The stored file path is checked to stay inside uploads/.
router.delete('/:id', authMiddleware, adminOnly, async (req, res) => {
  try {
    if (!/^\d+$/.test(String(req.params.id))) {
      return res.status(400).json({ error: 'Invalid id' });
    }
    const contribution = await ContributionsModel.getById(req.params.id);
    if (!contribution) {
      return res.status(404).json({ error: 'Contribution not found' });
    }

    if (contribution.file_url) {
      const filePath = resolveUploadPath(UPLOADS_ROOT, contribution.file_url);
      if (filePath && fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
    }

    await ContributionsModel.delete(req.params.id);
    res.json({ message: 'Contribution deleted successfully' });
  } catch (err) {
    res.status(500).json({ error: 'Deletion failed' });
  }
});

export default router;
