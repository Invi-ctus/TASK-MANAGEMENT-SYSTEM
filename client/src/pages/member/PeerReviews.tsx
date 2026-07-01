import React, { useEffect, useState } from 'react';
import { api, errMsg } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { Avatar, Modal, Loader, EmptyState } from '../../components/ui';
import { IcoStar } from '../../lib/icons';

const Stars = ({ value, onPick }: { value: number; onPick?: (n: number) => void }) => (
  <div className="row" style={{ gap: 4 }}>
    {[1, 2, 3, 4, 5].map((n) => (
      <span key={n} onClick={() => onPick?.(n)} style={{ cursor: onPick ? 'pointer' : 'default', color: n <= value ? 'var(--accent)' : 'var(--border-strong)' }}>
        <IcoStar size={20} />
      </span>
    ))}
  </div>
);

export default function PeerReviews() {
  const toast = useToast();
  const [cohort, setCohort] = useState<any[]>([]);
  const [given, setGiven] = useState<any[]>([]);
  const [mine, setMine] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [target, setTarget] = useState<any>(null);
  const [kind, setKind] = useState<'peer_review' | 'collaboration'>('peer_review');
  const [score, setScore] = useState(0);
  const [comment, setComment] = useState('');

  const load = async () => {
    const [c, g, m] = await Promise.all([api.get('/users/cohort'), api.get('/peer/given'), api.get('/peer/mine')]);
    setCohort(c.data.cohort); setGiven(g.data.given); setMine(m.data); setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const hasGiven = (id: number, k: string) => given.some((x) => x.assessee_id === id && x.kind === k);

  const submit = async () => {
    if (!score) { toast('Pick a score 1-5.', 'error'); return; }
    try {
      await api.post('/peer', { assessee_id: target.id, kind, score, comment });
      toast('Assessment submitted.', 'success');
      setTarget(null); setScore(0); setComment('');
      load();
    } catch (err) { toast(errMsg(err), 'error'); }
  };

  const prAvg = mine?.aggregates?.find((a: any) => a.kind === 'peer_review');
  const coAvg = mine?.aggregates?.find((a: any) => a.kind === 'collaboration');

  return (
    <div className="page">
      <h1 className="page-title">Peer Reviews</h1>
      <p className="page-sub">Rate your peers' technical work and team collaboration. Your identity stays anonymous to those you review.</p>

      {loading ? <div style={{ marginTop: 22 }}><Loader /></div> : (
        <>
          <div className="grid grid-2" style={{ marginTop: 22 }}>
            <div className="card card-pad">
              <span className="card-title">My peer-review score</span>
              <div className="row" style={{ gap: 12, marginTop: 12 }}>
                <div style={{ fontSize: 32, fontWeight: 800 }}>{prAvg ? Number(prAvg.avg_score).toFixed(1) : '—'}</div>
                <div className="tiny">from {prAvg?.n || 0} peers</div>
              </div>
            </div>
            <div className="card card-pad">
              <span className="card-title">My collaboration score</span>
              <div className="row" style={{ gap: 12, marginTop: 12 }}>
                <div style={{ fontSize: 32, fontWeight: 800 }}>{coAvg ? Number(coAvg.avg_score).toFixed(1) : '—'}</div>
                <div className="tiny">from {coAvg?.n || 0} teammates</div>
              </div>
            </div>
          </div>

          {mine?.comments?.length > 0 && (
            <div className="card card-pad" style={{ marginTop: 18 }}>
              <h3 className="card-title" style={{ marginBottom: 12 }}>Anonymous feedback for you</h3>
              {mine.comments.map((c: any, i: number) => (
                <div key={i} className="card" style={{ padding: 12, marginBottom: 10 }}>
                  <span className="badge badge-grey">{c.kind === 'peer_review' ? 'Peer review' : 'Collaboration'}</span>
                  <p style={{ marginTop: 8, fontSize: 14 }}>{c.comment}</p>
                </div>
              ))}
            </div>
          )}

          <div className="card card-pad" style={{ marginTop: 18 }}>
            <h3 className="card-title" style={{ marginBottom: 14 }}>Evaluate your cohort</h3>
            {cohort.length === 0 ? <EmptyState title="No peers to review" sub="Peer review applies only to tasks shared with teammates. You currently have no team tasks, so there's nothing to assess." /> : (
              <div className="grid grid-3">
                {cohort.map((m) => (
                  <div key={m.id} className="card" style={{ padding: 16 }}>
                    <div className="row" style={{ gap: 10 }}><Avatar name={m.full_name} color={m.avatar_color} size="sm" /><div><div style={{ fontWeight: 600, fontSize: 14 }}>{m.full_name}</div><div className="tiny">{m.title || 'Member'}</div></div></div>
                    <div className="row" style={{ gap: 6, marginTop: 12 }}>
                      <span className={`badge ${hasGiven(m.id, 'peer_review') ? 'badge-green' : 'badge-grey'}`}>{hasGiven(m.id, 'peer_review') ? '✓ Peer' : 'Peer'}</span>
                      <span className={`badge ${hasGiven(m.id, 'collaboration') ? 'badge-green' : 'badge-grey'}`}>{hasGiven(m.id, 'collaboration') ? '✓ Collab' : 'Collab'}</span>
                    </div>
                    <button className="btn btn-ghost btn-sm btn-block" style={{ marginTop: 12 }} onClick={() => { setTarget(m); setKind('peer_review'); setScore(0); setComment(''); }}>Evaluate</button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}

      {target && (
        <Modal title={`Evaluate ${target.full_name}`} onClose={() => setTarget(null)}
          footer={<><button className="btn btn-ghost" onClick={() => setTarget(null)}>Cancel</button><button className="btn btn-primary" onClick={submit}>Submit</button></>}>
          <div className="field">
            <label className="label">Assessment type</label>
            <div className="pill-toggle">
              <button className={kind === 'peer_review' ? 'active' : ''} onClick={() => setKind('peer_review')}>Peer Review</button>
              <button className={kind === 'collaboration' ? 'active' : ''} onClick={() => setKind('collaboration')}>Collaboration</button>
            </div>
          </div>
          <div className="field"><label className="label">Score (1-5)</label><Stars value={score} onPick={setScore} /></div>
          <div className="field"><label className="label">Comment (optional)</label><textarea className="textarea" value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Share constructive feedback..." /></div>
        </Modal>
      )}
    </div>
  );
}
