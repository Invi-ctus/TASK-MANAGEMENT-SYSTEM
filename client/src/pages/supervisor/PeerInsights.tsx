import React, { useEffect, useMemo, useState } from 'react';
import { api } from '../../api/client';
import { Avatar, Loader, EmptyState, fmtDate } from '../../components/ui';
import { IcoStar } from '../../lib/icons';

export default function PeerInsights() {
  const [reviews, setReviews] = useState<any[]>([]);
  const [members, setMembers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [member, setMember] = useState('');
  const [kind, setKind] = useState('');

  useEffect(() => {
    (async () => {
      const { data } = await api.get('/analytics/peer-reviews');
      setReviews(data.reviews); setMembers(data.members); setLoading(false);
    })();
  }, []);

  const filtered = useMemo(() => reviews.filter((r) => {
    if (kind && r.kind !== kind) return false;
    if (member && String(r.assessor_id) !== member && String(r.assessee_id) !== member) return false;
    return true;
  }), [reviews, member, kind]);

  const stats = useMemo(() => {
    const peer = reviews.filter((r) => r.kind === 'peer_review');
    const collab = reviews.filter((r) => r.kind === 'collaboration');
    const avg = (a: any[]) => (a.length ? (a.reduce((s, r) => s + Number(r.score), 0) / a.length).toFixed(1) : '—');
    return { total: reviews.length, peerAvg: avg(peer), collabAvg: avg(collab) };
  }, [reviews]);

  if (loading) return <div className="page"><Loader /></div>;

  return (
    <div className="page">
      <div className="row between wrap">
        <div><h1 className="page-title">Peer Reviews</h1><p className="page-sub">See the peer and collaboration reviews team members gave each other. Members never see who reviewed them.</p></div>
      </div>

      <div className="grid grid-3" style={{ marginTop: 22 }}>
        <div className="stat"><div className="stat-label">Total reviews</div><div className="stat-value" style={{ fontSize: 26 }}>{stats.total}</div></div>
        <div className="stat"><div className="stat-label">Avg. peer-review score</div><div className="stat-value" style={{ fontSize: 26 }}>{stats.peerAvg}</div></div>
        <div className="stat"><div className="stat-label">Avg. collaboration score</div><div className="stat-value" style={{ fontSize: 26 }}>{stats.collabAvg}</div></div>
      </div>

      <div className="card" style={{ marginTop: 18 }}>
        <div className="row between wrap card-pad" style={{ paddingBottom: 0, gap: 10 }}>
          <span className="card-title">Who reviewed whom</span>
          <div className="row" style={{ gap: 10 }}>
            <select className="select" style={{ maxWidth: 200 }} value={member} onChange={(e) => setMember(e.target.value)}>
              <option value="">All members</option>
              {members.map((m) => <option key={m.id} value={m.id}>{m.full_name}</option>)}
            </select>
            <div className="pill-toggle">
              {[['', 'All'], ['peer_review', 'Peer'], ['collaboration', 'Collab']].map(([v, l]) => (
                <button key={v} className={kind === v ? 'active' : ''} onClick={() => setKind(v)}>{l}</button>
              ))}
            </div>
          </div>
        </div>

        {filtered.length === 0 ? (
          <EmptyState icon={<IcoStar size={56} />} title="No peer reviews to show" sub="Reviews appear here once team members evaluate each other." />
        ) : (
          <div className="table-scroll">
            <table className="table" style={{ marginTop: 12 }}>
              <thead><tr><th>Reviewer</th><th>Reviewed</th><th>Type</th><th>Score</th><th>Comment</th><th>Date</th></tr></thead>
              <tbody>
                {filtered.map((r) => (
                  <tr key={r.id}>
                    <td><div className="row" style={{ gap: 8 }}><Avatar name={r.assessor_name} color={r.assessor_color} size="sm" /><span style={{ fontWeight: 600 }}>{r.assessor_name}</span></div></td>
                    <td><div className="row" style={{ gap: 8 }}><Avatar name={r.assessee_name} color={r.assessee_color} size="sm" /><span style={{ fontWeight: 600 }}>{r.assessee_name}</span></div></td>
                    <td><span className={`badge ${r.kind === 'peer_review' ? 'badge-brand' : 'badge-grey'}`}>{r.kind === 'peer_review' ? 'Peer' : 'Collaboration'}</span></td>
                    <td><strong>{r.score}/5</strong></td>
                    <td className="muted" style={{ maxWidth: 320 }}>{r.comment || '—'}</td>
                    <td className="muted">{fmtDate(r.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
