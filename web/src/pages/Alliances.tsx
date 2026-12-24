import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Crown, Pencil, Plus, Trash2, UserMinus, X } from 'lucide-react';
import { FormModal, type FormSpec } from '../components/FormModal';
import { api, fmtDate, fmtNum, fmtShort } from '../lib/api';
import { useLoad, useSession } from '../lib/session';
import { levelLabel, resName, t } from '../lib/i18n';
import { QualityTag } from './Plans';
import { memberCount } from './Overview';
import { Async, Button, Empty, Field, Input, Modal, Note, PageHeader, Panel, Tag, useAction, useConfirm } from '../components/ui';

export function Alliances() {
  const { has } = useSession();
  const state = useLoad<any>('/alliances');
  const [creating, setCreating] = useState(false);
  const [leader, setLeader] = useState<any>(null);
  const { busy, run } = useAction();
  const { confirm, node } = useConfirm();
  async function create(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const ok = await run(() => api('/alliances', { body: { tag: f.get('tag'), name: f.get('name'), description: f.get('description'), leader_user_id: leader?.id ?? null } }), t('Alliance created'));
    if (ok) { setCreating(false); setLeader(null); state.reload(); }
  }
  async function del(a: any) {
    if (await confirmDeleteAlliance(confirm, a) && await run(() => api(`/alliances/${a.id}`, { method: 'DELETE' }), t('Alliance deleted'))) state.reload();
  }
  return (
    <>
      {node}
      <PageHeader title={t('Alliances')} lead={t('Every alliance in the kingdom has its own space.')}
        actions={has('alliance_manager') && <Button variant="primary" icon={<Plus size={16} />} onClick={() => setCreating(true)}>{t('Add alliance')}</Button>} />
      <Async state={state}>{(d) => d.alliances.length ? (
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>{t('Tag')}</th><th>{t('Name')}</th><th>{t('Leader')}</th><th className="num">{t('Members')}</th><th className="num">{t('Reported power')}</th>{has('alliance_manager') && <th />}</tr></thead>
            <tbody>
              {d.alliances.map((a: any) => (
                <tr key={a.id}>
                  <td><Link to={`/alliances/${a.id}`}><b>[{a.tag}]</b></Link></td>
                  <td>{a.name}</td><td>{a.leader ?? <span className="muted">{t('Not set')}</span>}</td>
                  <td className="num">{a.member_count}</td><td className="num" title={fmtNum(a.total_power)}>{a.total_power ? fmtShort(a.total_power) : '—'}</td>
                  {has('alliance_manager') && <td className="row-actions">
                    <Button variant="quiet" icon={<Trash2 size={16} />} onClick={() => del(a)} aria-label={t('Delete [{tag}]', { tag: a.tag })} title={t('Delete alliance')} />
                  </td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : <Empty title={t('No alliances yet')}>{has('alliance_manager') ? t('Add GTO first, then the other alliances in the kingdom.') : t('The kingdom admin will add alliances.')}</Empty>}</Async>
      {creating && (
        <Modal title={t('Add alliance')} onClose={() => { setCreating(false); setLeader(null); }}>
          <form onSubmit={create} className="stack">
            <Field label={t('Tag')} hint={t('2–6 letters or numbers, as shown in game.')}><Input name="tag" required maxLength={6} /></Field>
            <Field label={t('Name')}><Input name="name" required /></Field>
            <Field label={t('Description')}><textarea className="input" name="description" rows={3} /></Field>
            <div className="field">
              <span className="field-label">{t('R5 leader (optional)')}</span>
              {leader ? (
                <div className="list-row picked">
                  <span><Crown size={15} /> <b>{leader.display_name}</b> <small className="muted">{leader.ingame_name}</small></span>
                  <Button variant="quiet" icon={<X size={15} />} onClick={() => setLeader(null)} aria-label={t('Clear')} />
                </div>
              ) : <PlayerPicker path="/alliances/free-players" action={t('Choose')} onPick={setLeader} />}
              <small className="muted">{t('The R5 can add players to this alliance only. They do not get admin access.')}</small>
            </div>
            <Button variant="primary" busy={busy} type="submit">{t('Add alliance')}</Button>
          </form>
        </Modal>
      )}
    </>
  );
}

const RANKS = ['R1', 'R2', 'R3', 'R4', 'R5'];

/** Ranks this viewer may hand out with the rank menu. R5 is set only with "Set R5". */
function assignable(isAdmin: boolean, myRank: string | null) {
  if (isAdmin || myRank === 'R5') return ['R1', 'R2', 'R3', 'R4'];
  return ['R1', 'R2', 'R3'];
}

function confirmDeleteAlliance(confirm: ReturnType<typeof useConfirm>['confirm'], a: any) {
  return confirm(t('Delete [{tag}] {name}?', { tag: a.tag, name: a.name }),
    <div className="stack">
      <p>{t('This removes the alliance, its alliance-only events and its announcements.')}</p>
      <p>{t('Player accounts are kept. Its members become players without an alliance and can be added to another one.')}</p>
    </div>, t('Delete alliance'));
}

/** Search box + result list. Used to pick a player. */
function PlayerPicker({ path, action, onPick }: { path: string; action: string; onPick: (u: any) => void }) {
  const [term, setTerm] = useState('');
  const results = useLoad<any>(`${path}?q=${encodeURIComponent(term)}`, [term]);
  return (
    <div className="stack">
      <Input value={term} onChange={(e) => setTerm(e.target.value)} placeholder={t('Display or in-game name')} aria-label={t('Search players')} />
      <Async state={results}>{(d) => d.users.length ? (
        <ul className="list picker-list">
          {d.users.map((u: any) => (
            <li key={u.id} className="list-row">
              <span><b>{u.display_name}</b> <small className="muted">{u.ingame_name}</small></span>
              <Button onClick={() => onPick(u)}>{action}</Button>
            </li>
          ))}
        </ul>
      ) : <p className="muted small">{t('No matching players')}</p>}</Async>
    </div>
  );
}

export function AllianceDetail() {
  const { id } = useParams();
  const { user, refresh, has } = useSession();
  const state = useLoad<any>(`/alliances/${id}`, [id]);
  const [adding, setAdding] = useState(false);
  const [edit, setEdit] = useState<FormSpec | null>(null);
  const [tab, setTab] = useState<'members' | 'shared'>('members');
  const [settingLeader, setSettingLeader] = useState(false);
  const navigate = useNavigate();
  const { run } = useAction();
  const { confirm, node } = useConfirm();

  async function deleteAlliance(a: any) {
    if (await confirmDeleteAlliance(confirm, a) && await run(() => api(`/alliances/${a.id}`, { method: 'DELETE' }), t('Alliance deleted'))) {
      await refresh();
      navigate('/alliances');
    }
  }
  async function setRank(userId: number, rank: string) {
    if (await run(() => api(`/alliances/${id}/members/${userId}`, { method: 'PATCH', body: { rank } }), t('Rank updated'))) state.reload();
  }
  async function remove(m: any) {
    const self = m.id === user!.id;
    if (!(await confirm(self ? t('Leave this alliance?') : t('Remove {name}?', { name: m.display_name }),
      self ? t('Your shared plans stop being visible to this alliance.') : t('They lose access to alliance-only events and announcements.'),
      self ? t('Leave alliance') : t('Remove member')))) return;
    if (await run(() => api(`/alliances/${id}/members/${m.id}`, { method: 'DELETE' }), self ? t('You left the alliance') : t('Member removed'))) {
      if (self) await refresh();
      state.reload();
    }
  }

  return (
    <Async state={state}>{(d) => {
      const isAdmin = has('alliance_manager');
      const ranksFor = () => assignable(isAdmin, d.viewer.rank);
      /** R5 is changed only with "Set R5"; leaders only act on lower ranks. */
      const canEditRank = (m: any) => d.viewer.can_manage && m.id !== user!.id && m.rank !== 'R5' &&
        (isAdmin || RANKS.indexOf(m.rank) < RANKS.indexOf(d.viewer.rank ?? 'R1'));
      return (
      <>
        {node}
        {edit && <FormModal {...edit} onClose={() => setEdit(null)} />}
        <PageHeader title={`[${d.alliance.tag}] ${d.alliance.name}`} lead={d.alliance.description || undefined}
          actions={<>
            <Link className="btn btn-ghost" to={`/announcements?alliance_id=${d.alliance.id}`}>{t('Announcements')}</Link>
            <Link className="btn btn-ghost" to="/events">{t('Events')}</Link>
            {d.viewer.can_manage && <Button icon={<Pencil size={16} />} onClick={() => setEdit({
              title: t('Edit alliance'),
              fields: [
                ...(has('alliance_manager') ? [{ name: 'tag', label: t('Tag'), value: d.alliance.tag, required: true, max: 6, hint: t('2–6 letters or numbers, as shown in game.') }] : []),
                { name: 'name', label: t('Name'), value: d.alliance.name, required: true, max: 60 },
                { name: 'description', label: t('Description'), value: d.alliance.description, type: 'textarea' as const, max: 1000 },
              ],
              submit: async (v) => { const ok = await run(() => api(`/alliances/${d.alliance.id}`, { method: 'PATCH', body: v }), t('Alliance saved')); if (ok) state.reload(); return !!ok; },
            })}>{t('Edit')}</Button>}
            {has('alliance_manager') && <Button icon={<Crown size={16} />} onClick={() => setSettingLeader(true)}>{t('Set R5')}</Button>}
            {has('alliance_manager') && <Button variant="danger" icon={<Trash2 size={16} />} onClick={() => deleteAlliance(d.alliance)}>{t('Delete')}</Button>}
            {d.viewer.can_manage && <Button variant="primary" icon={<Plus size={16} />} onClick={() => setAdding(true)}>{t('Add member')}</Button>}
          </>} />
        {!has('alliance_manager') && d.viewer.can_manage && (
          <Note>{d.viewer.rank === 'R5'
            ? t('You are R5 of this alliance. You can add players and set ranks R1–R4 here. Only the kingdom admin can change R5 or delete the alliance.')
            : t('You are R4 of this alliance. You can add players and set ranks R1–R3 here.')}</Note>
        )}
        {d.viewer.can_manage && d.viewer.is_member && (
          <div className="tabs" role="tablist">
            <button role="tab" aria-selected={tab === 'members'} onClick={() => setTab('members')}>{t('Members')}</button>
            <button role="tab" aria-selected={tab === 'shared'} onClick={() => setTab('shared')}>{t('Shared with leaders')}</button>
          </div>
        )}
        {tab === 'members' ? (
          <Panel>
            {d.members.length ? (
              <div className="table-wrap">
                <table className="table">
                  <thead><tr><th>{t('Player')}</th><th>{t('In-game name')}</th><th>{t('Rank')}</th><th className="num">{t('Power')}</th><th>{t('Joined')}</th><th /></tr></thead>
                  <tbody>
                    {d.members.map((m: any) => (
                      <tr key={m.id}>
                        <td>{m.display_name}{m.id === user!.id && <Tag tone="muted">{t('You')}</Tag>}</td>
                        <td>{m.ingame_name ?? '—'}</td>
                        <td>{canEditRank(m) ? (
                          <select className="input input-sm" value={m.rank} onChange={(e) => setRank(m.id, e.target.value)} aria-label={t('Rank for {name}', { name: m.display_name })}>
                            {ranksFor().map((r) => <option key={r}>{r}</option>)}
                          </select>
                        ) : <Tag tone={m.rank >= 'R4' ? 'gold' : undefined}>{m.rank}</Tag>}</td>
                        <td className="num">{m.power ? fmtShort(m.power) : '—'}</td>
                        <td>{fmtDate(m.joined_at)}</td>
                        <td className="row-actions">
                          {(m.id === user!.id ? m.rank !== 'R5' || has('alliance_manager') : canEditRank(m)) && (
                            <Button variant="quiet" icon={<UserMinus size={16} />} onClick={() => remove(m)} aria-label={m.id === user!.id ? t('Leave alliance') : t('Remove {name}?', { name: m.display_name })} />
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : <Empty title={t('No members yet')} />}
            {d.viewer.can_manage && <p className="muted small">{t('R4 manages R1–R3. R5 can also appoint R4. Only the kingdom admin chooses the R5, with "Set R5".')}</p>}
          </Panel>
        ) : <SharedData allianceId={d.alliance.id} />}
        {adding && <AddMember allianceId={d.alliance.id} ranks={ranksFor()} onDone={() => { setAdding(false); state.reload(); }} />}
        {settingLeader && <SetLeader alliance={d.alliance} members={d.members} onDone={(changed) => { setSettingLeader(false); if (changed) { refresh(); state.reload(); } }} />}
      </>
      );
    }}</Async>
  );
}

function SetLeader({ alliance, members, onDone }: { alliance: any; members: any[]; onDone: (changed: boolean) => void }) {
  const { run } = useAction();
  const current = members.find((m) => m.rank === 'R5');
  async function pick(u: any) {
    if (await run(() => api(`/alliances/${alliance.id}/leader`, { method: 'PUT', body: { user_id: u.id } }),
      t('{name} is now R5 of [{tag}]', { name: u.display_name, tag: alliance.tag }))) onDone(true);
  }
  const others = members.filter((m) => m.rank !== 'R5');
  return (
    <Modal title={t('Set R5 for [{tag}]', { tag: alliance.tag })} onClose={() => onDone(false)}>
      <div className="stack">
        <p className="muted">{current
          ? t('Current R5: {name}. If you choose someone else, {name} becomes R4.', { name: current.display_name })
          : t('This alliance has no R5 yet.')}</p>
        <p className="muted small">{t('The R5 can add players to this alliance and set ranks R1–R4. They cannot delete the alliance, change R5, or open admin pages.')}</p>
        {others.length > 0 && (
          <div className="field">
            <span className="field-label">{t('Choose from this alliance')}</span>
            <ul className="list picker-list">
              {others.map((m) => (
                <li key={m.id} className="list-row">
                  <span><b>{m.display_name}</b> <small className="muted">{m.ingame_name}</small> <Tag tone="muted">{m.rank}</Tag></span>
                  <Button onClick={() => pick(m)}>{t('Make R5')}</Button>
                </li>
              ))}
            </ul>
          </div>
        )}
        <div className="field">
          <span className="field-label">{t('Or choose a player without an alliance')}</span>
          <PlayerPicker path={`/alliances/${alliance.id}/candidates`} action={t('Make R5')} onPick={pick} />
        </div>
      </div>
    </Modal>
  );
}

function AddMember({ allianceId, ranks, onDone }: { allianceId: number; ranks: string[]; onDone: () => void }) {
  const [term, setTerm] = useState('');
  const [rank, setRank] = useState('R1');
  const results = useLoad<any>(`/alliances/${allianceId}/candidates?q=${encodeURIComponent(term)}`, [term]);
  const { run } = useAction();
  async function add(userId: number) {
    if (await run(() => api(`/alliances/${allianceId}/members`, { body: { user_id: userId, rank } }), t('Member added'))) onDone();
  }
  return (
    <Modal title={t('Add member')} onClose={onDone}>
      <div className="stack">
        <div className="row">
          <Field label={t('Search players')}><Input value={term} onChange={(e) => setTerm(e.target.value)} placeholder={t('Display or in-game name')} autoFocus /></Field>
          <Field label={t('Rank')}><select className="input" value={rank} onChange={(e) => setRank(e.target.value)}>{ranks.map((r) => <option key={r}>{r}</option>)}</select></Field>
        </div>
        <p className="muted small">{t('Only players who have an account and are not in another alliance are listed.')}</p>
        <Async state={results}>{(d) => d.users.length ? (
          <ul className="list">
            {d.users.map((u: any) => (
              <li key={u.id} className="list-row">
                <span><b>{u.display_name}</b> <small className="muted">{u.ingame_name}</small></span>
                <Button onClick={() => add(u.id)}>{t('Add as {rank}', { rank })}</Button>
              </li>
            ))}
          </ul>
        ) : <Empty title={t('No matching players')} />}</Async>
      </div>
    </Modal>
  );
}

function SharedData({ allianceId }: { allianceId: number }) {
  const state = useLoad<any>(`/alliances/${allianceId}/shared`, [allianceId]);
  return (
    <Async state={state}>{(d) => {
      const byUser = new Map<string, Record<string, number>>();
      for (const r of d.inventory) byUser.set(r.display_name, { ...(byUser.get(r.display_name) ?? {}), [r.resource_key]: r.amount });
      const keys = Array.from(new Set(d.inventory.map((r: any) => r.resource_key))) as string[];
      return (
        <div className="stack">
          <Note>{t('Only what each member chose to share appears here. Members can stop sharing at any time. Viewing this page is recorded in the audit history.')}</Note>
          <Panel title={t('Shared inventories')}>
            {byUser.size ? (
              <div className="table-wrap"><table className="table">
                <thead><tr><th>{t('Member')}</th>{keys.map((k) => <th key={k} className="num">{resName(k)}</th>)}</tr></thead>
                <tbody>{[...byUser].map(([name, inv]) => (
                  <tr key={name}><td>{name}</td>{keys.map((k) => <td key={k} className="num" title={fmtNum(inv[k])}>{inv[k] != null ? fmtShort(inv[k]) : '—'}</td>)}</tr>
                ))}</tbody>
              </table></div>
            ) : <Empty title={t('No one is sharing inventory')} />}
          </Panel>
          <Panel title={t('Shared upgrade plans')}>
            {d.plans.length ? (
              <ul className="list">{d.plans.map((p: any) => (
                <li key={p.id} className="list-row"><span><b>{p.name}</b> <small className="muted">{t('by {name}', { name: p.display_name })}</small></span>
                  <span><QualityTag result={p.result} /></span></li>
              ))}</ul>
            ) : <Empty title={t('No shared plans')} />}
          </Panel>
          <Panel title={t('Shared building levels')}>
            {d.buildings.length ? (
              <div className="table-wrap"><table className="table">
                <thead><tr><th>{t('Member')}</th><th>{t('Building')}</th><th className="num">{t('Level')}</th></tr></thead>
                <tbody>{d.buildings.map((b: any, i: number) => <tr key={i}><td>{b.display_name}</td><td>{b.building}</td><td className="num">{levelLabel(b.level)}</td></tr>)}</tbody>
              </table></div>
            ) : <Empty title={t('No one is sharing building levels')} />}
          </Panel>
        </div>
      );
    }}</Async>
  );
}
