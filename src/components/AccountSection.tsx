import { useEffect, useMemo, useState } from 'react';
import {
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonIcon,
  IonItem,
  IonLabel,
  IonList,
  IonListHeader,
  IonModal,
  IonNote,
  IonSpinner,
  IonTitle,
  IonToolbar,
  useIonAlert,
  useIonToast,
} from '@ionic/react';
import {
  archiveOutline,
  cloudDoneOutline,
  desktopOutline,
  keyOutline,
  logOutOutline,
  peopleOutline,
  personAddOutline,
  personCircleOutline,
  trashOutline,
} from 'ionicons/icons';
import { useSync } from './ServerGate';
import { api } from '../data/server';
import { readBrowserData, useStore } from '../data/store';

/** Réglages → « Compte et enregistrement » : compte, comptes des autres responsables, sauvegardes du serveur. */
const AccountSection: React.FC = () => {
  const { mode, user, info, logout, reload, localReason } = useSync();
  const { replaceAll } = useStore();
  const [presentAlert] = useIonAlert();
  const [presentToast] = useIonToast();
  const [users, setUsers] = useState<{ name: string }[]>([]);
  const [backupsOpen, setBackupsOpen] = useState(false);
  const [backups, setBackups] = useState<{ file: string; date: string; size: number }[] | null>(null);
  const browserData = useMemo(() => (mode === 'server' ? readBrowserData() : null), [mode]);

  const toast = (message: string, color = 'success') => presentToast({ message, duration: 2500, color, position: 'top' });
  const loadUsers = () => api.users().then((r) => setUsers(r.users)).catch(() => undefined);

  useEffect(() => {
    if (mode === 'server') loadUsers();
  }, [mode]);

  if (mode === 'local') {
    return (
      <IonList inset>
        <IonListHeader><IonLabel>Enregistrement des données</IonLabel></IonListHeader>
        <IonItem lines="none">
          <IonIcon icon={desktopOutline} slot="start" color="warning" />
          <IonLabel className="ion-text-wrap">
            <h3>Dans ce navigateur uniquement</h3>
            <p>
              Les données ne sont pas sur le serveur : un autre navigateur ou appareil ne les verra pas. Exportez
              régulièrement une sauvegarde ci-dessous.
              {localReason && localReason !== 'développement' && <> ({localReason})</>}
            </p>
          </IonLabel>
        </IonItem>
      </IonList>
    );
  }

  const changePassword = () =>
    presentAlert({
      header: 'Changer mon mot de passe',
      inputs: [
        { name: 'current', type: 'password', placeholder: 'Mot de passe actuel', attributes: { autocomplete: 'current-password' } },
        { name: 'next', type: 'password', placeholder: 'Nouveau (10 caractères minimum)', attributes: { autocomplete: 'new-password' } },
        { name: 'confirm', type: 'password', placeholder: 'Confirmer le nouveau', attributes: { autocomplete: 'new-password' } },
      ],
      buttons: [
        { text: 'Annuler', role: 'cancel' },
        {
          text: 'Enregistrer',
          handler: (v: { current: string; next: string; confirm: string }) => {
            if (v.next !== v.confirm) {
              toast('Les deux nouveaux mots de passe ne sont pas identiques.', 'danger');
              return false;
            }
            api.password(v.current, v.next).then(() => toast('Mot de passe modifié'), (e) => toast(e.message, 'danger'));
            return true;
          },
        },
      ],
    });

  const addUser = () =>
    presentAlert({
      header: 'Ajouter un compte',
      message: 'Pour un autre responsable de l’association (président, secrétaire…). Il aura accès à toutes les données.',
      inputs: [
        { name: 'user', type: 'text', placeholder: "Nom d'utilisateur" },
        { name: 'password', type: 'password', placeholder: 'Mot de passe (10 caractères minimum)', attributes: { autocomplete: 'new-password' } },
      ],
      buttons: [
        { text: 'Annuler', role: 'cancel' },
        {
          text: 'Créer',
          handler: (v: { user: string; password: string }) => {
            api.addUser(v.user.trim(), v.password).then(
              () => { toast(`Compte « ${v.user.trim()} » créé`); loadUsers(); },
              (e) => toast(e.message, 'danger'),
            );
          },
        },
      ],
    });

  const removeUser = (name: string) =>
    presentAlert({
      header: 'Supprimer ce compte ?',
      message: `« ${name} » ne pourra plus se connecter. Les données ne sont pas touchées.`,
      buttons: [
        { text: 'Annuler', role: 'cancel' },
        {
          text: 'Supprimer',
          role: 'destructive',
          handler: () => api.removeUser(name).then(loadUsers, (e) => toast(e.message, 'danger')),
        },
      ],
    });

  const openBackups = () => {
    setBackups(null);
    setBackupsOpen(true);
    api.backups().then((r) => setBackups(r.backups), (e) => { toast(e.message, 'danger'); setBackups([]); });
  };

  const restore = (file: string, date: string) =>
    presentAlert({
      header: 'Revenir à cette sauvegarde ?',
      message: `Les données redeviendront celles du ${new Date(date).toLocaleString('fr-FR')}. L'état actuel est lui-même sauvegardé avant.`,
      buttons: [
        { text: 'Annuler', role: 'cancel' },
        {
          text: 'Restaurer',
          handler: () =>
            api.restore(file).then(
              async () => { setBackupsOpen(false); await reload(); toast('Sauvegarde restaurée'); },
              (e) => toast(e.message, 'danger'),
            ),
        },
      ],
    });

  const recoverBrowserData = () =>
    browserData &&
    presentAlert({
      header: 'Récupérer les données de ce navigateur ?',
      message: `Ce navigateur contient encore des données de l'ancienne version (${browserData.members.length} membre(s), ${browserData.transactions.length} opération(s)). Elles remplaceront les données actuelles du serveur, qui sont sauvegardées avant.`,
      buttons: [
        { text: 'Annuler', role: 'cancel' },
        { text: 'Récupérer', role: 'destructive', handler: () => { replaceAll(browserData); toast('Données récupérées et envoyées sur le serveur'); } },
      ],
    });

  const savedAt = info?.savedAt ? info.savedAt.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) : null;

  return (
    <>
      <IonList inset>
        <IonListHeader><IonLabel>Compte et enregistrement</IonLabel></IonListHeader>
        <IonItem>
          <IonIcon icon={cloudDoneOutline} slot="start" color="success" />
          <IonLabel className="ion-text-wrap">
            <h3>Données enregistrées sur le serveur</h3>
            <p>
              Dans un dossier privé de l'hébergement, que les mises à jour du site ne touchent pas. Sauvegarde automatique
              toutes les heures.
              {savedAt && <> Dernier enregistrement à {savedAt}.</>}
              {info?.state === 'error' && <> <strong>{info.message}</strong></>}
            </p>
          </IonLabel>
        </IonItem>
        <IonItem>
          <IonIcon icon={personCircleOutline} slot="start" color="primary" />
          <IonLabel>Connecté en tant que <strong>{user}</strong></IonLabel>
        </IonItem>
        <IonItem button detail={false} onClick={changePassword}>
          <IonIcon icon={keyOutline} slot="start" color="primary" />
          <IonLabel>Changer mon mot de passe</IonLabel>
        </IonItem>
        <IonItem button detail={false} onClick={openBackups}>
          <IonIcon icon={archiveOutline} slot="start" color="primary" />
          <IonLabel>Sauvegardes du serveur</IonLabel>
        </IonItem>
        {browserData && (
          <IonItem button detail={false} onClick={recoverBrowserData}>
            <IonIcon icon={desktopOutline} slot="start" color="primary" />
            <IonLabel className="ion-text-wrap">
              Récupérer les données restées dans ce navigateur
              <p>{browserData.members.length} membre(s), {browserData.transactions.length} opération(s)</p>
            </IonLabel>
          </IonItem>
        )}
        <IonItem button detail={false} onClick={() => logout()} lines="none">
          <IonIcon icon={logOutOutline} slot="start" color="medium" />
          <IonLabel>Se déconnecter</IonLabel>
        </IonItem>
      </IonList>

      <IonList inset>
        <IonListHeader>
          <IonLabel>Comptes ({users.length})</IonLabel>
          <IonButton size="small" onClick={addUser}>
            <IonIcon icon={personAddOutline} slot="start" /> Ajouter
          </IonButton>
        </IonListHeader>
        {users.map((u) => (
          <IonItem key={u.name}>
            <IonIcon icon={peopleOutline} slot="start" color="medium" />
            <IonLabel>{u.name}{u.name === user && <IonNote> (vous)</IonNote>}</IonLabel>
            {u.name !== user && (
              <IonButton slot="end" fill="clear" color="danger" aria-label={`Supprimer le compte ${u.name}`} onClick={() => removeUser(u.name)}>
                <IonIcon slot="icon-only" icon={trashOutline} />
              </IonButton>
            )}
          </IonItem>
        ))}
      </IonList>

      <IonModal isOpen={backupsOpen} onDidDismiss={() => setBackupsOpen(false)}>
        <IonHeader>
          <IonToolbar>
            <IonTitle>Sauvegardes du serveur</IonTitle>
            <IonButtons slot="end"><IonButton onClick={() => setBackupsOpen(false)}>Fermer</IonButton></IonButtons>
          </IonToolbar>
        </IonHeader>
        <IonContent className="ion-padding">
          <IonNote style={{ display: 'block', marginBottom: 8 }}>
            Une copie est faite au plus une fois par heure, et avant chaque restauration ou effacement important. Les 200
            dernières sont conservées.
          </IonNote>
          {backups === null ? (
            <div className="auth-center"><IonSpinner name="crescent" /></div>
          ) : backups.length === 0 ? (
            <p>Aucune sauvegarde pour l'instant : la première sera faite au prochain enregistrement.</p>
          ) : (
            <IonList inset>
              {backups.map((b) => (
                <IonItem key={b.file} button detail={false} onClick={() => restore(b.file, b.date)}>
                  <IonIcon icon={archiveOutline} slot="start" color="medium" />
                  <IonLabel>
                    {new Date(b.date).toLocaleString('fr-FR', { dateStyle: 'full', timeStyle: 'short' })}
                    <p>{Math.max(1, Math.round(b.size / 1024))} Ko</p>
                  </IonLabel>
                  <IonButton slot="end" fill="clear">Restaurer</IonButton>
                </IonItem>
              ))}
            </IonList>
          )}
        </IonContent>
      </IonModal>
    </>
  );
};

export default AccountSection;
