import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  IonButton,
  IonCheckbox,
  IonContent,
  IonInput,
  IonItem,
  IonList,
  IonNote,
  IonPage,
  IonSpinner,
  useIonAlert,
} from '@ionic/react';
import { StoreProvider, isDemoData, readBrowserData } from '../data/store';
import { AppData } from '../data/types';
import { api, ApiError, Saver, SyncInfo } from '../data/server';
import { LOGO_SRC } from '../assets/logo';

/** Ce que l'application sait du stockage : serveur (avec compte) ou navigateur seul. */
interface SyncContextValue {
  mode: 'server' | 'local';
  user: string | null;
  info: SyncInfo | null;
  logout: () => Promise<void>;
  /** Recharge les données depuis le serveur (après une restauration de sauvegarde par exemple). */
  reload: () => Promise<void>;
  /** Raison pour laquelle on est en mode navigateur alors qu'un serveur était attendu. */
  localReason?: string;
}

const SyncContext = createContext<SyncContextValue>({
  mode: 'local',
  user: null,
  info: null,
  logout: async () => undefined,
  reload: async () => undefined,
});
export const useSync = () => useContext(SyncContext);

type Phase =
  | { name: 'checking' }
  | { name: 'unavailable'; message: string; detail: string }
  | { name: 'local'; reason?: string }
  | { name: 'setup' }
  | { name: 'login'; message?: string }
  | { name: 'ready'; user: string; data: AppData | null; version: number; key: number };

/** Le build de démonstration (artefact) et le serveur de développement n'ont pas de serveur PHP. */
const LOCAL_ONLY = !!import.meta.env.VITE_HASH_ROUTER;

const AuthScreen: React.FC<{ title: string; intro?: React.ReactNode; children: React.ReactNode }> = ({ title, intro, children }) => (
  <IonPage>
    <IonContent className="auth-page">
      <div className="auth-card">
        <div className="auth-logo"><img src={LOGO_SRC} alt="" /></div>
        <h1>{title}</h1>
        {intro && <div className="auth-intro">{intro}</div>}
        {children}
      </div>
    </IonContent>
  </IonPage>
);

const ServerGate: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [phase, setPhase] = useState<Phase>(LOCAL_ONLY ? { name: 'local' } : { name: 'checking' });
  const [info, setInfo] = useState<SyncInfo | null>(null);
  const saverRef = useRef<Saver | null>(null);
  const [presentAlert] = useIonAlert();

  // formulaires
  const [user, setUser] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const browserData = useMemo(() => readBrowserData(), []);
  const [sendBrowserData, setSendBrowserData] = useState(() => !!browserData && !isDemoData(browserData));

  const openData = useCallback(async (name: string) => {
    const stored = await api.load();
    saverRef.current?.dispose();
    const saver = new Saver(stored.version);
    saverRef.current = saver;
    saver.subscribe(setInfo);
    setPhase((p) => ({
      name: 'ready',
      user: name,
      data: stored.data,
      version: stored.version,
      key: p.name === 'ready' ? p.key + 1 : 1,
    }));
  }, []);

  const check = useCallback(async () => {
    setPhase({ name: 'checking' });
    try {
      const s = await api.status();
      if (!s.configured) setPhase({ name: 'setup' });
      else if (!s.user) setPhase({ name: 'login' });
      else await openData(s.user);
    } catch (e) {
      const err = e as ApiError;
      if (err.code === 'no_server' && import.meta.env.DEV) {
        setPhase({ name: 'local', reason: 'développement' });
      } else if (err.code === 'no_php' || err.code === 'no_server') {
        setPhase({
          name: 'unavailable',
          message: "Le serveur de données n'est pas encore activé sur l'hébergement.",
          detail:
            err.code === 'no_php'
              ? "PHP n'est pas activé pour ce domaine. Dans Plesk : Hébergement et DNS → Paramètres d'hébergement → cochez « Prise en charge de PHP » (version 8)."
              : "Le fichier api/data.php ne répond pas. Vérifiez que PHP est activé pour ce domaine dans Plesk (Paramètres d'hébergement → Prise en charge de PHP).",
        });
      } else {
        setPhase({ name: 'unavailable', message: err.message, detail: err.code === 'network' ? '' : `Code : ${err.status}` });
      }
    }
  }, [openData]);

  useEffect(() => {
    if (!LOCAL_ONLY) check();
  }, [check]);

  // avertit avant de fermer l'onglet si des modifications ne sont pas encore enregistrées
  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (saverRef.current?.hasUnsaved) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, []);

  // conflit : quelqu'un a enregistré entre-temps depuis un autre appareil
  useEffect(() => {
    if (info?.state !== 'conflict' || !info.conflict) return;
    const when = info.conflict.updatedAt ? new Date(info.conflict.updatedAt).toLocaleString('fr-FR') : '';
    presentAlert({
      header: 'Modifié depuis un autre appareil',
      message: `Les données ont été enregistrées${info.conflict.updatedBy ? ` par ${info.conflict.updatedBy}` : ''}${
        when ? ` le ${when}` : ''
      } pendant que vous travailliez. Que faire de vos dernières modifications ?`,
      backdropDismiss: false,
      buttons: [
        { text: 'Recharger la version du serveur', handler: () => { if (phase.name === 'ready') openData(phase.user); } },
        { text: 'Garder mes modifications', handler: () => { saverRef.current?.overwrite(info.conflict!.version); } },
      ],
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [info?.state]);

  const submitSetup = async () => {
    setError('');
    if (password !== confirm) return setError('Les deux mots de passe ne sont pas identiques.');
    setBusy(true);
    try {
      const r = await api.setup(user.trim(), password, sendBrowserData && browserData ? browserData : undefined);
      setPassword('');
      setConfirm('');
      await openData(r.user);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const submitLogin = async (name?: string) => {
    setError('');
    setBusy(true);
    try {
      const r = await api.login((name ?? user).trim(), password);
      setPassword('');
      if (phase.name === 'ready' && saverRef.current) {
        // reconnexion après expiration : on garde l'écran et on reprend l'enregistrement
        saverRef.current.resume();
      } else await openData(r.user);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const logout = useCallback(async () => {
    if (saverRef.current?.hasUnsaved) await saverRef.current.flush();
    try {
      await api.logout();
    } catch {
      /* déjà déconnecté */
    }
    saverRef.current?.dispose();
    saverRef.current = null;
    setInfo(null);
    setUser('');
    setPhase({ name: 'login', message: 'Vous êtes déconnecté.' });
  }, []);

  const reload = useCallback(async () => {
    if (phase.name === 'ready') await openData(phase.user);
  }, [phase, openData]);

  const onChange = useCallback((d: AppData) => saverRef.current?.schedule(d), []);

  const ctx = useMemo<SyncContextValue>(
    () => ({
      mode: phase.name === 'ready' ? 'server' : 'local',
      user: phase.name === 'ready' ? phase.user : null,
      info,
      logout,
      reload,
      localReason: phase.name === 'local' ? phase.reason : undefined,
    }),
    [phase, info, logout, reload],
  );

  const field = (label: string, value: string, set: (v: string) => void, type: 'text' | 'password' = 'text', auto?: string) => (
    <IonItem>
      <IonInput
        label={label}
        labelPlacement="stacked"
        type={type}
        value={value}
        autocomplete={auto as never}
        onIonInput={(e) => set(e.detail.value ?? '')}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            if (phase.name === 'setup') submitSetup();
            else submitLogin(phase.name === 'ready' ? user || phase.user : undefined);
          }
        }}
      />
    </IonItem>
  );

  // ---------------------------------------------------------------------------
  if (phase.name === 'checking') {
    return (
      <AuthScreen title="Chargement…">
        <div className="auth-center"><IonSpinner name="crescent" /></div>
      </AuthScreen>
    );
  }

  if (phase.name === 'unavailable') {
    return (
      <AuthScreen title="Serveur de données indisponible" intro={<p>{phase.message}</p>}>
        {phase.detail && <IonNote className="auth-detail">{phase.detail}</IonNote>}
        <IonButton expand="block" onClick={check}>Réessayer</IonButton>
        <IonButton expand="block" fill="clear" onClick={() => setPhase({ name: 'local', reason: phase.message })}>
          Continuer avec les données de ce navigateur
        </IonButton>
        <IonNote className="auth-detail">
          Dans ce cas, les données restent enregistrées dans ce navigateur uniquement, comme avant.
        </IonNote>
      </AuthScreen>
    );
  }

  if (phase.name === 'setup') {
    const stats = browserData
      ? `${browserData.members.length} membre(s), ${browserData.transactions.length} opération(s)${isDemoData(browserData) ? ' — données de démonstration' : ''}`
      : '';
    return (
      <AuthScreen
        title="Première connexion"
        intro={
          <p>
            Les données seront désormais enregistrées <strong>sur le serveur</strong>, dans un dossier privé que les mises à
            jour du site ne touchent jamais, et accessibles depuis tous vos appareils. Créez le compte qui y donnera accès.
          </p>
        }
      >
        <IonList inset>
          {field("Nom d'utilisateur", user, setUser, 'text', 'username')}
          {field('Mot de passe (10 caractères minimum)', password, setPassword, 'password', 'new-password')}
          {field('Confirmer le mot de passe', confirm, setConfirm, 'password', 'new-password')}
        </IonList>
        {browserData && (
          <IonList inset>
            <IonItem lines="none">
              <IonCheckbox checked={sendBrowserData} onIonChange={(e) => setSendBrowserData(e.detail.checked)} justify="start" labelPlacement="end">
                <span className="ion-text-wrap">
                  Envoyer sur le serveur les données déjà présentes dans ce navigateur
                  <br />
                  <IonNote>{stats}</IonNote>
                </span>
              </IonCheckbox>
            </IonItem>
          </IonList>
        )}
        {error && <IonNote color="danger" className="auth-error">{error}</IonNote>}
        <IonButton expand="block" disabled={busy || !user.trim() || password.length < 10 || !confirm} onClick={submitSetup}>
          {busy ? <IonSpinner name="dots" /> : 'Créer le compte'}
        </IonButton>
      </AuthScreen>
    );
  }

  if (phase.name === 'login') {
    return (
      <AuthScreen title="Connexion" intro={phase.message && <p>{phase.message}</p>}>
        <IonList inset>
          {field("Nom d'utilisateur", user, setUser, 'text', 'username')}
          {field('Mot de passe', password, setPassword, 'password', 'current-password')}
        </IonList>
        {error && <IonNote color="danger" className="auth-error">{error}</IonNote>}
        <IonButton expand="block" disabled={busy || !user.trim() || !password} onClick={() => submitLogin()}>
          {busy ? <IonSpinner name="dots" /> : 'Se connecter'}
        </IonButton>
      </AuthScreen>
    );
  }

  if (phase.name === 'local') {
    return (
      <SyncContext.Provider value={ctx}>
        <StoreProvider>{children}</StoreProvider>
      </SyncContext.Provider>
    );
  }

  // prêt : données du serveur ; la clé force un rechargement complet après « Recharger »
  return (
    <SyncContext.Provider value={ctx}>
      <StoreProvider key={phase.key} initialData={phase.data} onChange={onChange}>
        {children}
      </StoreProvider>
      {info?.state === 'auth' && (
        <div className="auth-overlay">
          <div className="auth-card">
            <h1>Session expirée</h1>
            <p className="auth-intro">Reconnectez-vous : vos dernières modifications seront alors enregistrées.</p>
            <IonList inset>
              {field("Nom d'utilisateur", user || phase.user, setUser, 'text', 'username')}
              {field('Mot de passe', password, setPassword, 'password', 'current-password')}
            </IonList>
            {error && <IonNote color="danger" className="auth-error">{error}</IonNote>}
            <IonButton expand="block" disabled={busy || !password} onClick={() => submitLogin(user || phase.user)}>
              Se reconnecter
            </IonButton>
          </div>
        </div>
      )}
    </SyncContext.Provider>
  );
};

export default ServerGate;
