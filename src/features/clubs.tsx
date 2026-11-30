'use client';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { ChevronLeft, ChevronRight, Pencil, Trash2 } from 'lucide-react';
import { Button, Modal, Notice, PageHeader } from '@/components/ui';
import { TeamIdentity } from '@/components/team-identity';
import { api } from '@/lib/api';
import { useApp } from './app-provider';
import { TeamLogoInput } from './matches/team-logo-input';
import { saveTeamLogo, type TeamLogoDraft } from './matches/team-logo-files';

type ClubRow = { id: string; name: string; logoId: string | null };
type ClubPage = { clubs: ClubRow[]; total: number; pageSize: number };

export function ClubsScreen() {
  const app = useApp();
  const [query, setQuery] = useState(''),
    [page, setPage] = useState(1),
    [data, setData] = useState<ClubPage>(),
    [error, setError] = useState(''),
    [editing, setEditing] = useState<ClubRow>(),
    [removing, setRemoving] = useState<ClubRow>(),
    [version, setVersion] = useState(0);
  const offline = !app.demo && !app.online;
  useEffect(() => {
    if (app.demo || offline) return;
    let stale = false;
    const timer = setTimeout(() => {
      api<ClubPage>(`clubs?q=${encodeURIComponent(query)}&page=${page}`)
        .then((result) => {
          if (stale) return;
          // The last club of the last page was just removed.
          if (!result.clubs.length && page > 1) setPage(page - 1);
          else setData(result);
          setError('');
        })
        .catch((e: Error) => !stale && setError(e.message));
    }, 250);
    return () => {
      stale = true;
      clearTimeout(timer);
    };
  }, [query, page, version, app.demo, offline]);
  const reload = useCallback(() => setVersion((v) => v + 1), []);
  const pages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;
  return (
    <>
      <PageHeader title="Clubs" onBack={app.back} />
      {app.demo ? (
        <Notice>La gestion des clubs est disponible avec un compte.</Notice>
      ) : (
        <section className="panel">
          <div className="form">
            <label>
              Rechercher un club
              <input
                type="search"
                value={query}
                maxLength={100}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setPage(1);
                }}
              />
            </label>
          </div>
          {offline && <p className="muted">Connectez-vous pour gérer vos clubs.</p>}
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
          {data && (
            <>
              <p className="muted" role="status">
                {data.total} club(s)
              </p>
              {data.clubs.map((club) => (
                <div className="device-row" key={club.id}>
                  <div>
                    <strong>
                      <TeamIdentity name={club.name} logoId={club.logoId ?? undefined} />
                    </strong>
                  </div>
                  <button
                    type="button"
                    className="icon-button"
                    aria-label={`Modifier ${club.name}`}
                    disabled={offline}
                    onClick={() => setEditing(club)}
                  >
                    <Pencil size={18} />
                  </button>
                  <button
                    type="button"
                    className="icon-button"
                    aria-label={`Supprimer ${club.name}`}
                    disabled={offline}
                    onClick={() => setRemoving(club)}
                  >
                    <Trash2 size={18} />
                  </button>
                </div>
              ))}
              <div className="device-row">
                <Button variant="secondary" disabled={page <= 1} onClick={() => setPage(page - 1)}>
                  <ChevronLeft size={17} />
                  Précédent
                </Button>
                <span>
                  Page {page} / {pages}
                </span>
                <Button
                  variant="secondary"
                  disabled={page >= pages}
                  onClick={() => setPage(page + 1)}
                >
                  Suivant
                  <ChevronRight size={17} />
                </Button>
              </div>
            </>
          )}
        </section>
      )}
      {editing && (
        <Modal title="Modifier le club" onClose={() => setEditing(undefined)}>
          <ClubForm
            club={editing}
            onSaved={() => {
              setEditing(undefined);
              reload();
              void app.sync();
            }}
          />
        </Modal>
      )}
      {removing && (
        <Modal title="Supprimer le club" onClose={() => setRemoving(undefined)}>
          <div className="form">
            <p>
              Retirer « {removing.name} » de la liste ? Les rencontres existantes gardent leur nom
              et leur logo.
            </p>
            <Button
              variant="danger"
              onClick={() =>
                void api(`clubs/${removing.id}`, 'DELETE')
                  .then(reload)
                  .catch((e: Error) => setError(e.message))
                  .finally(() => setRemoving(undefined))
              }
            >
              Supprimer
            </Button>
          </div>
        </Modal>
      )}
    </>
  );
}

function ClubForm({ club, onSaved }: { club: ClubRow; onSaved: () => void }) {
  const app = useApp();
  const [name, setName] = useState(club.name),
    [logo, setLogo] = useState<TeamLogoDraft>({ id: club.logoId ?? undefined }),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const logoId = (await saveTeamLogo(logo, app.store!, false)) ?? null;
      await api(`clubs/${club.id}`, 'PATCH', { name, logoId });
      onSaved();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Enregistrement impossible.');
      setBusy(false);
    }
  }
  return (
    <form
      className="form"
      onSubmit={submit}
      data-dirty={name !== club.name || !!logo.file || (logo.id ?? null) !== club.logoId}
    >
      <label>
        Nom du club
        <input value={name} required maxLength={100} onChange={(e) => setName(e.target.value)} />
      </label>
      <TeamLogoInput label="Logo du club" value={logo} disabled={busy} onChange={setLogo} />
      <p className="muted">Le changement s’applique aussi aux rencontres de ce club.</p>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <Button type="submit" disabled={busy}>
        Enregistrer
      </Button>
    </form>
  );
}
