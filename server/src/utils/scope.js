import { pool } from '../config/db.js';

// Returns the list of member ids a supervisor is responsible for
// (members belonging to any team owned by the supervisor).
export async function memberIdsForSupervisor(supervisorId) {
  const [rows] = await pool.execute(
    `SELECT DISTINCT tm.member_id AS id
       FROM teams t JOIN team_members tm ON tm.team_id = t.id
      WHERE t.supervisor_id = ?`,
    [supervisorId]
  );
  return rows.map((r) => r.id);
}

// True if the supervisor supervises the given member.
export async function supervises(supervisorId, memberId) {
  const ids = await memberIdsForSupervisor(supervisorId);
  return ids.includes(Number(memberId));
}

// Returns the list of member ids who share at least one team with the given
// member (excluding the member themselves). Peer reviews are scoped to these.
export async function teammateIds(memberId) {
  const [rows] = await pool.execute(
    `SELECT DISTINCT tm.member_id AS id
       FROM team_members tm
      WHERE tm.member_id <> ?
        AND tm.team_id IN (SELECT team_id FROM team_members WHERE member_id = ?)`,
    [memberId, memberId]
  );
  return rows.map((r) => r.id);
}

// True if the two members belong to at least one common team.
export async function areTeammates(memberA, memberB) {
  const ids = await teammateIds(memberA);
  return ids.includes(Number(memberB));
}

// Returns member ids the given member may peer-review. Peer review only applies
// to genuine collaboration, so a member can rate another member ONLY when:
//   1. they share at least one task (a task assigned to >1 person), AND
//   2. they belong to the same group/team.
// A task assigned to a single person has no co-assignees, so it produces no
// peers to review.
export async function peerCollaboratorIds(memberId) {
  const [rows] = await pool.execute(
    `SELECT DISTINCT ta.member_id AS id
       FROM task_assignments ta
      WHERE ta.member_id <> ?
        AND ta.task_id IN (SELECT task_id FROM task_assignments WHERE member_id = ?)
        AND ta.member_id IN (
          SELECT tm.member_id FROM team_members tm
           WHERE tm.team_id IN (SELECT team_id FROM team_members WHERE member_id = ?)
        )`,
    [memberId, memberId, memberId]
  );
  return rows.map((r) => r.id);
}

// True if the assessor is allowed to peer-review the assessee.
export async function canPeerReview(assessorId, assesseeId) {
  const ids = await peerCollaboratorIds(assessorId);
  return ids.includes(Number(assesseeId));
}
