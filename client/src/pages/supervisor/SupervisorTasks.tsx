import React, { useEffect, useState } from 'react';
import { api, errMsg } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { Modal, Avatar, PriorityBadge, fmtDate, Loader, EmptyState, Spinner } from '../../components/ui';
import { IcoPlus, IcoTasks, IcoTrash } from '../../lib/icons';

export default function SupervisorTasks() {
  const toast = useToast();
  const [tasks, setTasks] = useState<any[]>([]);
  const [members, setMembers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState<any>({ title: '', description: '', priority: 'Medium', start_date: '', deadline: '', member_ids: [], subtasks: '' });

  const load = async () => {
    const [t, m] = await Promise.all([api.get('/tasks'), api.get('/users/members')]);
    setTasks(t.data.tasks); setMembers(m.data.members); setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const toggleMember = (id: number) => setForm((f: any) => ({ ...f, member_ids: f.member_ids.includes(id) ? f.member_ids.filter((x: number) => x !== id) : [...f.member_ids, id] }));

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api.post('/tasks', { ...form, subtasks: form.subtasks.split('\n').filter((s: string) => s.trim()) });
      toast('Task created and assigned.', 'success');
      setOpen(false);
      setForm({ title: '', description: '', priority: 'Medium', start_date: '', deadline: '', member_ids: [], subtasks: '' });
      load();
    } catch (err) { toast(errMsg(err), 'error'); } finally { setBusy(false); }
  };

  const del = async (id: number) => {
    if (!confirm('Delete this task?')) return;
    await api.delete(`/tasks/${id}`);
    toast('Task deleted.', 'success');
    load();
  };

  return (
    <div className="page">
      <div className="row between wrap">
        <div><h1 className="page-title">Tasks</h1><p className="page-sub">Create, assign and track tasks across your team.</p></div>
        <button className="btn btn-primary" onClick={() => setOpen(true)}><IcoPlus size={16} /> New task</button>
      </div>

      <div className="card" style={{ marginTop: 22 }}>
        {loading ? <div className="card-pad"><Loader /></div> : tasks.length === 0 ? (
          <EmptyState icon={<IcoTasks size={56} />} title="No tasks yet" sub="Create your first task to get started." />
        ) : (
          <table className="table">
            <thead><tr><th>Task</th><th>Priority</th><th>Assignees</th><th>Progress</th><th>Deadline</th><th></th></tr></thead>
            <tbody>
              {tasks.map((t) => {
                const total = Number(t.assignee_count) || 0;
                const done = Number(t.completed_count) || 0;
                return (
                  <tr key={t.id}>
                    <td style={{ fontWeight: 600 }}>{t.title}</td>
                    <td><PriorityBadge priority={t.priority} /></td>
                    <td>{total}</td>
                    <td><div className="row" style={{ gap: 8 }}><div className="progress" style={{ width: 80 }}><span style={{ width: total ? `${(done / total) * 100}%` : '0%' }} /></div><span className="tiny">{done}/{total}</span></div></td>
                    <td className="muted">{fmtDate(t.deadline)}</td>
                    <td><button className="icon-btn" onClick={() => del(t.id)} title="Delete"><IcoTrash size={15} /></button></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {open && (
        <Modal title="Create new task" onClose={() => setOpen(false)} wide
          footer={<><button className="btn btn-primary" onClick={() => setOpen(false)}>Create & assign</button><button className="btn btn-ghost" onClick={create} disabled={busy}>{busy ? <Spinner /> : 'Cancel'}</button></>}>
          <form onSubmit={create}>
            <div className="field"><label className="label">Title *</label><input className="input" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="e.g. Implement login API" required /></div>
            <div className="field"><label className="label">Description</label><textarea className="textarea" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></div>
            <div className="grid grid-3">
              <div className="field"><label className="label">Priority</label><select className="select" value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })}><option>High</option><option>Medium</option><option>Low</option></select></div>
              <div className="field"><label className="label">Start date</label><input className="input" type="date" value={form.start_date} onChange={(e) => setForm({ ...form, start_date: e.target.value })} /></div>
              <div className="field"><label className="label">Deadline *</label><input className="input" type="datetime-local" value={form.deadline} onChange={(e) => setForm({ ...form, deadline: e.target.value })} required /></div>
            </div>
            <div className="field">
              <label className="label">Assign to members * ({form.member_ids.length} selected)</label>
              <div className="grid grid-2" style={{ gap: 8, maxHeight: 180, overflowY: 'auto' }}>
                {members.map((m) => (
                  <div key={m.id} className="card" style={{ padding: 10, cursor: 'pointer', borderColor: form.member_ids.includes(m.id) ? 'var(--brand)' : 'var(--border)', background: form.member_ids.includes(m.id) ? 'var(--brand-soft)' : 'var(--surface)' }} onClick={() => toggleMember(m.id)}>
                    <div className="row" style={{ gap: 8 }}><Avatar name={m.full_name} color={m.avatar_color} size="sm" /><span style={{ fontSize: 13, fontWeight: 600 }}>{m.full_name}</span></div>
                  </div>
                ))}
                {members.length === 0 && <p className="tiny">No members in your team yet.</p>}
              </div>
            </div>
            <div className="field"><label className="label">Subtasks (one per line)</label><textarea className="textarea" value={form.subtasks} onChange={(e) => setForm({ ...form, subtasks: e.target.value })} placeholder={'Plan approach\nImplement\nReview'} /></div>
          </form>
        </Modal>
      )}
    </div>
  );
}
