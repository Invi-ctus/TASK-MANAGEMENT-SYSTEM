import { Router } from 'express';
import { pool } from '../config/db.js';
import { authenticate } from '../middleware/auth.js';
import { requireRole } from '../middleware/rbac.js';
import { asyncHandler, HttpError } from '../middleware/error.js';
import { logActivity } from '../utils/notify.js';
import { canPeerReview } from '../utils/scope.js';

const router = Router();
router.use(authenticate);

// Returns the current open evaluation cycle (creates a default one if none).
async function currentCycle() {
  const [rows] = await pool.execute(`SELECT * FROM evaluation_cycles WHERE status = 'open' ORDER BY id DESC LIMIT 1`);
  if (rows.length) return rows[0];
  const start = new Date();
  const end = new Date(Date.now() + 14 * 864e5);
  const [r] = await pool.execute(
    `INSERT INTO evaluation_cycles (name, start_date, end_date, status) VALUES (?, ?, ?, 'open')`,
    ['Current Cycle', start.toISOString().slice(0, 10), end.toISOString().slice(0, 10)]
  );
  const [created] = await pool.execute(`SELECT * FROM evaluation_cycles WHERE id = ?`, [r.insertId]);
  return created[0];
}

// GET /api/peer/cycle
router.get('/cycle', asyncHandler(async (req, res) => res.json({ cycle: await currentCycle() })));

// POST /api/peer  (member submits a peer_review or collaboration rating)
router.post(
  '/',
  requireRole('member'),
  asyncHandler(async (req, res) => {
    const { assessee_id, kind, score, comment } = req.body;
    if (!['peer_review', 'collaboration'].includes(kind)) throw new HttpError(400, 'Invalid assessment kind.');
    if (!(Number(score) >= 1 && Number(score) <= 5)) throw new HttpError(400, 'Score must be between 1 and 5.');
    if (Number(assessee_id) === req.user.id) throw new HttpError(400, 'You cannot evaluate yourself.');

    // Peer review requires real collaboration: same group AND a shared task
    // assigned to more than one person. Solo tasks are not peer-reviewed.
    if (!(await canPeerReview(req.user.id, assessee_id))) {
      throw new HttpError(403, 'You can only evaluate group members you share a team task with.');
    }

    const cycle = await currentCycle();
    await pool.execute(
      `INSERT INTO peer_assessments (cycle_id, assessor_id, assessee_id, kind, score, comment)
       VALUES (?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE score = VALUES(score), comment = VALUES(comment)`,
      [cycle.id, req.user.id, assessee_id, kind, score, comment || null]
    );
    await logActivity(req.user.id, 'peer_review', { assessee_id, kind }, null);
    res.status(201).json({ message: 'Assessment submitted.' });
  })
);

// GET /api/peer/mine  (member view: aggregated scores + ANONYMISED comments)
// SRS 4.2 one-directional anonymity: assessee never sees who rated them.
router.get(
  '/mine',
  requireRole('member'),
  asyncHandler(async (req, res) => {
    const [agg] = await pool.execute(
      `SELECT kind, AVG(score) AS avg_score, COUNT(*) AS n FROM peer_assessments
       WHERE assessee_id = ? GROUP BY kind`,
      [req.user.id]
    );
    const [comments] = await pool.execute(
      `SELECT kind, comment, created_at FROM peer_assessments
       WHERE assessee_id = ? AND comment IS NOT NULL AND comment <> '' ORDER BY created_at DESC`,
      [req.user.id]
    );
    // Deliberately omit assessor identity.
    res.json({ aggregates: agg, comments });
  })
);

// GET /api/peer/given  (which cohort members the current member has already rated)
router.get(
  '/given',
  requireRole('member'),
  asyncHandler(async (req, res) => {
    const [rows] = await pool.execute(
      `SELECT assessee_id, kind FROM peer_assessments WHERE assessor_id = ?`,
      [req.user.id]
    );
    res.json({ given: rows });
  })
);

export default router;
