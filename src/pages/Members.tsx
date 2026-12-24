import { useEffect, useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import {
  IonBadge,
  IonButton,
  IonButtons,
  IonChip,
  IonContent,
  IonFab,
  IonFabButton,
  IonHeader,
  IonIcon,
  IonItem,
  IonItemOption,
  IonItemOptions,
  IonItemSliding,
  IonLabel,
  IonList,
  IonPage,
  IonSearchbar,
  IonSegment,
  IonSegmentButton,
  IonTitle,
  IonToolbar,
  useIonAlert,
} from '@ionic/react';
import { add, business, downloadOutline, peopleOutline, person, trash } from 'ionicons/icons';
import { useStore } from '../data/store';
import { cotisationYears, currentYear, downloadFile, normalize, toCsv } from '../data/utils';
import { MemberKind } from '../data/types';
import {
  compareMembers,
  isCompany,
  memberDisplayName,
  memberInitials,
  memberSearchText,
  personName,
  representativesOf,
} from '../data/member';
import MemberForm from '../components/MemberForm';

type Filter = 'tous' | 'ajour' | 'retard' | 'inactifs';

const Members: React.FC = () => {
  const { members, subscriptions, isUpToDate, deleteMember } = useStore();
  const location = useLocation();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('tous');
  const [kind, setKind] = useState<'tous' | MemberKind>('tous');
  const [formOpen, setFormOpen] = useState(false);
  const [presentAlert] = useIonAlert();
  const [year, setYear] = useState(currentYear());
  const years = cotisationYears(subscriptions);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const f = params.get('filtre');
    if (f === 'retard' || f === 'ajour') setFilter(f);
    const y = Number(params.get('annee'));
    if (y > 1900) setYear(y);
  }, [location.search]);

  const list = useMemo(() => {
    const q = normalize(query);
    return members
      .filter((m) => {
        if (filter === 'inactifs') return !m.active;
        if (!m.active) return filter === 'tous';
        if (filter === 'ajour') return isUpToDate(m.id, year);
        if (filter === 'retard') return !isUpToDate(m.id, year);
        return true;
      })
      .filter((m) => kind === 'tous' || (kind === 'entreprise') === isCompany(m))
      .filter((m) => !q || memberSearchText(m).includes(q))
      .sort(compareMembers);
  }, [members, query, filter, kind, isUpToDate, year]);
  const companyCount = members.filter(isCompany).length;

  const exportCsv = () => {
    const rows = [
      ['Type', 'Nom / Raison sociale', 'Prénom', 'SIRET', 'Représentants', 'E-mail', 'Téléphone', 'Adresse', 'Rôle', 'Adhésion', 'Actif', `Cotisation ${year}`],
      ...[...members].sort(compareMembers).map((m) => [
        isCompany(m) ? 'Entreprise' : 'Particulier',
        isCompany(m) ? memberDisplayName(m) : m.lastName,
        isCompany(m) ? '' : m.firstName,
        m.siret ?? '',
        representativesOf(m)
          .map((r) => [personName(r), r.position, r.email, r.phone].filter(Boolean).join(' – '))
          .join(' | '),
        m.email, m.phone, m.address, m.role, m.joinDate,
        m.active ? 'Oui' : 'Non', isUpToDate(m.id, year) ? 'À jour' : 'Non payée',
      ]),
    ];
    downloadFile(`membres-${new Date().toISOString().slice(0, 10)}.csv`, toCsv(rows), 'text/csv');
  };

  const confirmDelete = (id: string, name: string) =>
    presentAlert({
      header: 'Supprimer le membre ?',
      message: `${name} sera retiré(e) de la liste et des événements. L'historique comptable est conservé.`,
      buttons: [
        { text: 'Annuler', role: 'cancel' },
        { text: 'Supprimer', role: 'destructive', handler: () => deleteMember(id) },
      ],
    });

  return (
    <IonPage>
      <IonHeader>
        <IonToolbar color="primary">
          <IonTitle>Membres ({members.length})</IonTitle>
          <IonButtons slot="end">
            <IonButton onClick={exportCsv} aria-label="Exporter en CSV">
              <IonIcon slot="icon-only" icon={downloadOutline} />
            </IonButton>
          </IonButtons>
        </IonToolbar>
        <IonToolbar>
          <IonSearchbar placeholder="Rechercher" value={query} onIonInput={(e) => setQuery(e.detail.value ?? '')} />
        </IonToolbar>
        <IonToolbar>
          <IonSegment value={filter} onIonChange={(e) => setFilter(e.detail.value as Filter)} scrollable>
            <IonSegmentButton value="tous"><IonLabel>Tous</IonLabel></IonSegmentButton>
            <IonSegmentButton value="ajour"><IonLabel>À jour {year}</IonLabel></IonSegmentButton>
            <IonSegmentButton value="retard"><IonLabel>Non payée {year}</IonLabel></IonSegmentButton>
            <IonSegmentButton value="inactifs"><IonLabel>Inactifs</IonLabel></IonSegmentButton>
          </IonSegment>
        </IonToolbar>
      </IonHeader>
      <IonContent>
        <div className="year-bar">
          <span>Cotisation</span>
          <div className="year-chips" role="group" aria-label="Année de cotisation">
            {years.map((y) => (
              <IonChip key={y} outline={y !== year} color={y === year ? 'primary' : 'medium'} onClick={() => setYear(y)} aria-pressed={y === year}>
                <IonLabel>
                  {y} <span className="chip-count">{members.filter((m) => m.active && isUpToDate(m.id, y)).length}</span>
                </IonLabel>
              </IonChip>
            ))}
          </div>
        </div>
        <div className="kind-chips" role="group" aria-label="Type de membre">
          {([
            ['tous', `Tous (${members.length})`],
            ['particulier', `Particuliers (${members.length - companyCount})`],
            ['entreprise', `Entreprises (${companyCount})`],
          ] as const).map(([k, label]) => (
            <IonChip key={k} outline={kind !== k} color={kind === k ? 'primary' : 'medium'} onClick={() => setKind(k)} aria-pressed={kind === k}>
              {k === 'entreprise' && <IonIcon icon={business} />}
              {k === 'particulier' && <IonIcon icon={person} />}
              <IonLabel>{label}</IonLabel>
            </IonChip>
          ))}
        </div>
        {list.length === 0 ? (
          <div className="empty-state">
            <IonIcon icon={peopleOutline} />
            <p>{members.length === 0 ? 'Aucun membre. Ajoutez le premier avec le bouton +.' : 'Aucun résultat.'}</p>
          </div>
        ) : (
          <IonList>
            {list.map((m) => {
              const ok = isUpToDate(m.id, year);
              return (
                <IonItemSliding key={m.id}>
                  <IonItem routerLink={`/membres/${m.id}`} detail>
                    <div slot="start" className={`avatar-initials${isCompany(m) ? ' company' : ''}`}>
                      {isCompany(m) ? <IonIcon icon={business} aria-label="Entreprise" /> : memberInitials(m)}
                    </div>
                    <IonLabel>
                      <h2>{memberDisplayName(m)}</h2>
                      <p>
                        {isCompany(m)
                          ? representativesOf(m).map(personName).join(', ') || 'Aucun représentant'
                          : `${m.role}${m.email ? ` · ${m.email}` : ''}`}
                      </p>
                    </IonLabel>
                    {!m.active ? (
                      <IonBadge slot="end" color="medium">Inactif</IonBadge>
                    ) : (
                      <IonBadge slot="end" color={ok ? 'success' : 'warning'}>{ok ? `${year} payée` : `${year} à payer`}</IonBadge>
                    )}
                  </IonItem>
                  <IonItemOptions side="end">
                    <IonItemOption color="danger" onClick={() => confirmDelete(m.id, memberDisplayName(m))}>
                      <IonIcon slot="icon-only" icon={trash} />
                    </IonItemOption>
                  </IonItemOptions>
                </IonItemSliding>
              );
            })}
          </IonList>
        )}

        <IonFab slot="fixed" vertical="bottom" horizontal="end">
          <IonFabButton onClick={() => setFormOpen(true)} aria-label="Ajouter un membre">
            <IonIcon icon={add} />
          </IonFabButton>
        </IonFab>
        <MemberForm isOpen={formOpen} onClose={() => setFormOpen(false)} />
      </IonContent>
    </IonPage>
  );
};

export default Members;
