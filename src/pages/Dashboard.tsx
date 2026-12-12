import {
  IonCard,
  IonCardContent,
  IonCardHeader,
  IonCardTitle,
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonIcon,
  IonItem,
  IonLabel,
  IonList,
  IonNote,
  IonPage,
  IonProgressBar,
  IonTitle,
  IonToolbar,
} from '@ionic/react';
import { alertCircle, calendarOutline, heart, moon, sunny } from 'ionicons/icons';
import { useTheme } from '../theme/useTheme';
import { LOGO_SRC } from '../assets/logo';
import { useStore } from '../data/store';
import { currentYear, euros, formatDate, formatDateTime } from '../data/utils';

const Dashboard: React.FC = () => {
  const { settings, members, events, transactions, donations, balance, isUpToDate } = useStore();
  const year = currentYear();
  const { dark, toggleTheme } = useTheme();

  const active = members.filter((m) => m.active);
  const upToDate = active.filter((m) => isUpToDate(m.id, year));
  const late = active.length - upToDate.length;
  const ratio = active.length ? upToDate.length / active.length : 0;

  const now = Date.now();
  const upcoming = events
    .filter((e) => new Date(e.date).getTime() >= now)
    .sort((a, b) => a.date.localeCompare(b.date));

  const yearTx = transactions.filter((t) => t.date.startsWith(String(year)));
  const income = yearTx.filter((t) => t.type === 'recette').reduce((s, t) => s + t.amount, 0);
  const expense = yearTx.filter((t) => t.type === 'dépense').reduce((s, t) => s + t.amount, 0);

  const yearDons = donations.filter((d) => d.date.startsWith(String(year)));
  const donTotal = yearDons.reduce((s, d) => s + d.amount, 0);

  const recent = [...transactions].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5);

  return (
    <IonPage>
      <IonHeader>
        <IonToolbar color="primary">
          <IonTitle>{settings.assoName}</IonTitle>
          <IonButtons slot="end">
            <IonButton onClick={toggleTheme} aria-label={dark ? 'Passer en mode clair' : 'Passer en mode sombre'}>
              <IonIcon slot="icon-only" icon={dark ? sunny : moon} />
            </IonButton>
          </IonButtons>
        </IonToolbar>
      </IonHeader>
      <IonContent>
        <IonHeader collapse="condense">
          <IonToolbar>
            <IonTitle size="large">{settings.assoName}</IonTitle>
          </IonToolbar>
        </IonHeader>

        <div className="logo-banner">
          <img src={LOGO_SRC} alt={settings.assoName} />
        </div>

        <div className="stat-grid">
          <IonCard routerLink="/membres">
            <IonCardContent>
              <div className="stat-label">Membres actifs</div>
              <div className="stat-value">{active.length}</div>
            </IonCardContent>
          </IonCard>
          <IonCard routerLink="/tresorerie">
            <IonCardContent>
              <div className="stat-label">Solde</div>
              <div className="stat-value" style={{ color: balance < 0 ? 'var(--ion-color-danger)' : undefined }}>
                {euros(balance)}
              </div>
            </IonCardContent>
          </IonCard>
          <IonCard routerLink="/evenements">
            <IonCardContent>
              <div className="stat-label">Événements à venir</div>
              <div className="stat-value">{upcoming.length}</div>
            </IonCardContent>
          </IonCard>
          <IonCard routerLink="/tresorerie">
            <IonCardContent>
              <div className="stat-label">Résultat {year}</div>
              <div className="stat-value" style={{ color: income - expense < 0 ? 'var(--ion-color-danger)' : undefined }}>
                {euros(income - expense)}
              </div>
            </IonCardContent>
          </IonCard>
        </div>

        <IonCard>
          <IonCardHeader>
            <IonCardTitle>Cotisations {year}</IonCardTitle>
          </IonCardHeader>
          <IonCardContent>
            <div className="progress-row">
              <span>{upToDate.length} / {active.length} membres à jour</span>
              <strong>{Math.round(ratio * 100)} %</strong>
            </div>
            <IonProgressBar value={ratio} color={ratio >= 0.8 ? 'success' : 'warning'} />
            {late > 0 && (
              <IonItem lines="none" routerLink="/membres?filtre=retard" detail className="ion-margin-top">
                <IonIcon icon={alertCircle} color="warning" slot="start" />
                <IonLabel>{late} membre{late > 1 ? 's' : ''} en attente de cotisation</IonLabel>
              </IonItem>
            )}
          </IonCardContent>
        </IonCard>

        <IonCard>
          <IonItem lines="none" routerLink="/dons" detail>
            <IonIcon icon={heart} slot="start" color="danger" />
            <IonLabel>
              <h2>Dons {year}</h2>
              <p>{yearDons.length} don{yearDons.length > 1 ? 's' : ''} · reçus fiscaux</p>
            </IonLabel>
            <span slot="end" className="amount">{euros(donTotal)}</span>
          </IonItem>
        </IonCard>

        <IonCard>
          <IonCardHeader>
            <IonCardTitle>Prochains événements</IonCardTitle>
          </IonCardHeader>
          {upcoming.length === 0 ? (
            <IonCardContent>Aucun événement prévu.</IonCardContent>
          ) : (
            <IonList lines="full">
              {upcoming.slice(0, 3).map((e) => (
                <IonItem key={e.id} routerLink={`/evenements/${e.id}`} detail>
                  <IonIcon icon={calendarOutline} slot="start" color="primary" />
                  <IonLabel>
                    <h3>{e.title}</h3>
                    <p>{formatDateTime(e.date)}{e.location ? ` · ${e.location}` : ''}</p>
                  </IonLabel>
                  <IonNote slot="end">{e.participantIds.length} inscrit{e.participantIds.length > 1 ? 's' : ''}</IonNote>
                </IonItem>
              ))}
            </IonList>
          )}
        </IonCard>

        <IonCard>
          <IonCardHeader>
            <IonCardTitle>Dernières opérations</IonCardTitle>
          </IonCardHeader>
          {recent.length === 0 ? (
            <IonCardContent>Aucune opération.</IonCardContent>
          ) : (
            <IonList lines="full">
              {recent.map((t) => (
                <IonItem key={t.id}>
                  <IonLabel>
                    <h3>{t.label}</h3>
                    <p>{formatDate(t.date)} · {t.category}</p>
                  </IonLabel>
                  <span slot="end" className={`amount ${t.type === 'recette' ? 'in' : 'out'}`}>
                    {t.type === 'recette' ? '+' : '−'}{euros(t.amount)}
                  </span>
                </IonItem>
              ))}
            </IonList>
          )}
        </IonCard>
      </IonContent>
    </IonPage>
  );
};

export default Dashboard;
