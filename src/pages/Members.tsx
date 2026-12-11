import { useEffect, useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import {
  IonBadge,
  IonButton,
  IonButtons,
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
import { add, downloadOutline, peopleOutline, trash } from 'ionicons/icons';
import { useStore } from '../data/store';
import { currentYear, downloadFile, initials, normalize, toCsv } from '../data/utils';
import MemberForm from '../components/MemberForm';

type Filter = 'tous' | 'ajour' | 'retard' | 'inactifs';

const Members: React.FC = () => {
  const { members, isUpToDate, deleteMember } = useStore();
  const location = useLocation();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('tous');
  const [formOpen, setFormOpen] = useState(false);
  const [presentAlert] = useIonAlert();
  const year = currentYear();

  useEffect(() => {
    const f = new URLSearchParams(location.search).get('filtre');
    if (f === 'retard') setFilter('retard');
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
      .filter((m) => !q || normalize(`${m.firstName} ${m.lastName} ${m.email} ${m.role}`).includes(q))
      .sort((a, b) => a.lastName.localeCompare(b.lastName, 'fr') || a.firstName.localeCompare(b.firstName, 'fr'));
  }, [members, query, filter, isUpToDate, year]);

  const exportCsv = () => {
    const rows = [
      ['Nom', 'Prénom', 'E-mail', 'Téléphone', 'Adresse', 'Rôle', 'Adhésion', 'Actif', `Cotisation ${year}`],
      ...members.map((m) => [
        m.lastName, m.firstName, m.email, m.phone, m.address, m.role, m.joinDate,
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
            <IonSegmentButton value="ajour"><IonLabel>À jour</IonLabel></IonSegmentButton>
            <IonSegmentButton value="retard"><IonLabel>En retard</IonLabel></IonSegmentButton>
            <IonSegmentButton value="inactifs"><IonLabel>Inactifs</IonLabel></IonSegmentButton>
          </IonSegment>
        </IonToolbar>
      </IonHeader>
      <IonContent>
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
                    <div slot="start" className="avatar-initials">{initials(m.firstName, m.lastName)}</div>
                    <IonLabel>
                      <h2>{m.firstName} {m.lastName}</h2>
                      <p>{m.role}{m.email ? ` · ${m.email}` : ''}</p>
                    </IonLabel>
                    {!m.active ? (
                      <IonBadge slot="end" color="medium">Inactif</IonBadge>
                    ) : (
                      <IonBadge slot="end" color={ok ? 'success' : 'warning'}>{ok ? 'À jour' : 'À payer'}</IonBadge>
                    )}
                  </IonItem>
                  <IonItemOptions side="end">
                    <IonItemOption color="danger" onClick={() => confirmDelete(m.id, `${m.firstName} ${m.lastName}`)}>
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
