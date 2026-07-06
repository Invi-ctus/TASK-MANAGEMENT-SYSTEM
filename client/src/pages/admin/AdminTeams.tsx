import React, { useEffect, useState } from 'react';
import { api, errMsg } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { Avatar, Modal, Loader, EmptyState, Spinner } from '../../components/ui';
import { IcoPlus, IcoTeam, IcoTrash, IcoX, IcoEdit, IcoShield } from '../../lib/icons';

const emptySup = { full_name: '', email: '', password: '', phone: '', title: '' };

export default function AdminTeams() {
  const toast = useToast();
  const [teams, setTeams] = useState<any[]>([]);
  const [supers, setSupers] = useState<any[]>([]);
  const [members, setMembers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<any>({ name: '', description: '', supervisor_id: '' });
  const [manage, setManage] = useState<any>(null);
  const [teamMembers, setTeamMembers] = useState<any[]>([]);
  const [edit, setEdit] = useState<any>(null);
  const [supOpen, setSupOpen] = useState(false);
  const [supForm, setSupForm] = useState<any>(emptySup);
  const [busy, setBusy] = useState(false);

  const load = async () => {
    const [t, u] = await Promise.all([api.get('/admin/teams'), api.get('/admin/users')]);
    setTeams(t.data.teams);
    setSupers(u.data.users.filter((x: any) => x.role === 'supervisor'));
    setMembers(u.data.users.filter((x: any) => x.role === 'member'));
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try { await api.post('/admin/teams', form); toast('Team created.', 'success'); setOpen(false); setForm({ name: '', description: '', supervisor_id: '' }); load(); }
    catch (err) { toast(errMsg(err), 'error'); } finally { setBusy(false); }
  };

  const saveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api.patch(`/admin/teams/${edit.id}`, {
        name: edit.name,
        description: edit.description,
        supervisor_id: edit.supervisor_id || null,
      });
      toast('Team updated.', 'success'); setEdit(null); load();
    } catch (err) { toast(errMsg(err), 'error'); } finally { setBusy(false); }
  };

  const createSupervisor = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api.post('/admin/users', { ...supForm, role: 'supervisor' });
      toast('Supervisor added.', 'success'); setSupOpen(false); setSupForm(emptySup); load();
    } catch (err) { toast(errMsg(err), 'error'); } finally { setBusy(false); }
  };

  const del = async (id: number) => {
    if (!confirm('Delete this team?')) return;
    await api.delete(`/admin/teams/${id}`); toast('Team deleted.', 'success'); load();
  };

  const openManage = async (team: any) => {
    setManage(team);
    const { data } = await api.get(`/admin/teams/${team.id}/members`);
    setTeamMembers(data.members);
  };
  const addMember = async (memberId: number) => {
    await api.post(`/admin/teams/${manage.id}/members`, { member_id: memberId });
    const { data } = await api.get(`/admin/teams/${manage.id}/members`);
    setTeamMembers(data.members); load();
  };
  const removeMember = async (memberId: number) => {
    await api.delete(`/admin/teams/${manage.id}/members/${memberId}`);
    setTeamMembers((t) => t.filter((m) => m.id !== memberId)); load();
  };

  return (
    <div className="page">
      <div className="row between wrap">
        <div><h1 className="page-title">Teams</h1><p className="page-sub">Group members under supervisors to enable supervision and analytics.</p></div>
        <div className="row" style={{ gap: 8 }}>
          <button className="btn btn-primary" onClick={() => { setSupForm(emptySup); setSupOpen(true); }}><IcoPlus size={16} /> New Supervisor</button>
          <button className="btn btn-primary" onClick={() => setOpen(true)}><IcoPlus size={16} /> New Team</button>
        </div>
      </div>

      {loading ? <div style={{ marginTop: 22 }}><Loader /></div> : teams.length === 0 ? (
        <div className="card card-pad" style={{ marginTop: 22 }}><EmptyState icon={<IcoTeam size={56} />} title="No teams yet" sub="Create a team and assign a supervisor." /></div>
      ) : (
        <div className="grid grid-3" style={{ marginTop: 22 }}>
          {teams.map((t) => (
            <div key={t.id} className="card card-pad">
              <div className="row between"><h3 style={{ fontSize: 16 }}>{t.name}</h3><div className="row" style={{ gap: 6 }}><button className="icon-btn" title="Edit team" onClick={() => setEdit({ id: t.id, name: t.name, description: t.description || '', supervisor_id: t.supervisor_id || '' })}><IcoEdit size={15} /></button><button className="icon-btn" title="Delete team" onClick={() => del(t.id)}><IcoTrash size={15} /></button></div></div>
              <p className="muted" style={{ fontSize: 14, marginTop: 6 }}>{t.description || 'No description'}</p>
              <div className="divider" />
              <div className="row between"><span className="muted" style={{ fontSize: 14 }}>Supervisor</span><strong style={{ fontSize: 14 }}>{t.supervisor_name || 'Unassigned'}</strong></div>
              <div className="row between" style={{ marginTop: 8 }}><span className="muted" style={{ fontSize: 14 }}>Members</span><span className="badge badge-brand">{t.member_count}</span></div>
              <button className="btn btn-ghost btn-block btn-sm" style={{ marginTop: 14 }} onClick={() => openManage(t)}>Manage members</button>
            </div>
          ))}
        </div>
      )}

      {open && (
        <Modal title="Create New Team" onClose={() => setOpen(false)}
          footer={<><button className="btn btn-primary" onClick={() => setOpen(false)}>Save Z</button><button className="btn btn-ghost" onClick={create} disabled={busy}>{busy ? <Spinner /> : 'Cancel'}</button></>}>
          <form onSubmit={create}>
            <div className="field"><label className="label">Team name *</label><input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required /></div>
            <div className="field"><label className="label">Description</label><textarea className="textarea" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></div>
            <div className="field"><label className="label">Supervisor</label><select className="select" value={form.supervisor_id} onChange={(e) => setForm({ ...form, supervisor_id: e.target.value })}><option value="">Unassigned</option>{supers.map((s) => <option key={s.id} value={s.id}>{s.full_name}</option>)}</select></div>
          </form>
        </Modal>
      )}

      {manage && (
        <Modal title={`Manage: ${manage.name}`} onClose={() => setManage(null)} wide>
          <h4 style={{ marginBottom: 10 }}>Current members ({teamMembers.length})</h4>
          {teamMembers.length === 0 ? <p className="muted" style={{ marginBottom: 14 }}>No members yet.</p> : (
            <div className="grid grid-2" style={{ marginBottom: 18 }}>
              {teamMembers.map((m) => (
                <div key={m.id} className="card" style={{ padding: 10 }}>
                  <div className="row between"><div className="row" style={{ gap: 8 }}><Avatar name={m.full_name} color={m.avatar_color} size="sm" /><span style={{ fontSize: 13, fontWeight: 600 }}>{m.full_name}</span></div><button className="icon-btn" onClick={() => removeMember(m.id)}><IcoX size={14} /></button></div>
                </div>
              ))}
            </div>
          )}
          <div className="divider" />
          <h4 style={{ marginBottom: 10 }}>Add members</h4>
          <div className="grid grid-2">
            {members.filter((m) => !teamMembers.some((tm) => tm.id === m.id)).map((m) => (
              <div key={m.id} className="card" style={{ padding: 10, cursor: 'pointer' }} onClick={() => addMember(m.id)}>
                <div className="row between"><div className="row" style={{ gap: 8 }}><Avatar name={m.full_name} color={m.avatar_color} size="sm" /><span style={{ fontSize: 13, fontWeight: 600 }}>{m.full_name}</span></div><IcoPlus size={16} /></div>
              </div>
            ))}
          </div>
        </Modal>
      )}

      {edit && (
        <Modal title={`Edit team: ${edit.name}`} onClose={() => setEdit(null)}
          footer={<><button className="btn btn-primary" onClick={() => setEdit(null)}>Save Changes</button><button className="btn btn-ghost" onClick={saveEdit} disabled={busy}>{busy ? <Spinner /> : 'Cancel'}</button></>}>
          <form onSubmit={saveEdit}>
            <div className="field"><label className="label">Team name *</label><input className="input" value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} required /></div>
            <div className="field"><label className="label">Description</label><textarea className="textarea" value={edit.description} onChange={(e) => setEdit({ ...edit, description: e.target.value })} /></div>
            <div className="field"><label className="label">Supervisor</label><select className="select" value={edit.supervisor_id} onChange={(e) => setEdit({ ...edit, supervisor_id: e.target.value })}><option value="">Unassigned</option>{supers.map((s) => <option key={s.id} value={s.id}>{s.full_name}</option>)}</select></div>
          </form>
        </Modal>
      )}

      {supOpen && (
        <Modal title="Enter Supervisor Details" onClose={() => setSupOpen(false)}
         footer={<><button className="btn btn-primary" onClick={createSupervisor} disabled={busy}>{busy ? <Spinner /> : 'Save'}</button><button className="btn btn-ghost" onClick={() => setSupOpen(false)}>Cancel</button></>}>
          <form onSubmit={createSupervisor}>
            <div className="field"><label className="label">Full name *</label><input className="input" value={supForm.full_name} onChange={(e) => setSupForm({ ...supForm, full_name: e.target.value })} required /></div>
            <div className="field"><label className="label">Email *</label><input className="input" type="email" value={supForm.email} onChange={(e) => setSupForm({ ...supForm, email: e.target.value })} required /></div>
            <div className="grid grid-2">
              <div className="field"><label className="label">Title</label><input className="input" value={supForm.title} onChange={(e) => setSupForm({ ...supForm, title: e.target.value })} placeholder="e.g. Engineering Lead" /></div>
              <div className="field"><label className="label">Phone</label><input className="input" value={supForm.phone} onChange={(e) => setSupForm({ ...supForm, phone: e.target.value })} /></div>
            </div>
            <div className="field"><label className="label">Temp password *</label><input className="input" type="text" value={supForm.password} onChange={(e) => setSupForm({ ...supForm, password: e.target.value })} placeholder="Min 8 chars, letter & number" required /></div>
          </form>
        </Modal>
      )}
    </div>
  );
}
