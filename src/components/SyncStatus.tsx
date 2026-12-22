import { IonIcon, IonSpinner } from '@ionic/react';
import { alertCircleOutline, checkmarkCircleOutline, cloudOfflineOutline, desktopOutline } from 'ionicons/icons';
import { useSync } from './ServerGate';

/** Petit indicateur d'enregistrement, en haut à gauche de la barre de menu. */
const SyncStatus: React.FC = () => {
  const { mode, info } = useSync();
  if (mode === 'local') {
    return (
      <div className="sync-status local" title="Les données sont enregistrées dans ce navigateur uniquement">
        <IonIcon icon={desktopOutline} aria-hidden="true" />
        <span>Ce navigateur</span>
      </div>
    );
  }
  if (!info) return null;
  const view = {
    saved: { icon: checkmarkCircleOutline, text: 'Enregistré', cls: 'ok' },
    pending: { icon: null, text: 'Enregistrement…', cls: 'busy' },
    saving: { icon: null, text: 'Enregistrement…', cls: 'busy' },
    error: { icon: cloudOfflineOutline, text: 'Non enregistré — nouvel essai…', cls: 'err' },
    conflict: { icon: alertCircleOutline, text: 'Conflit', cls: 'err' },
    auth: { icon: alertCircleOutline, text: 'Reconnexion nécessaire', cls: 'err' },
  }[info.state];
  return (
    <div className={`sync-status ${view.cls}`} role="status" aria-live="polite" title={info.message ?? 'Données enregistrées sur le serveur'}>
      {view.icon ? <IonIcon icon={view.icon} aria-hidden="true" /> : <IonSpinner name="dots" />}
      <span>{view.text}</span>
    </div>
  );
};

export default SyncStatus;
