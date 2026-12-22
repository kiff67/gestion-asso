import { useEffect, useRef, useState } from 'react';
import {
  IonButton,
  IonContent,
  IonHeader,
  IonIcon,
  IonInput,
  IonItem,
  IonLabel,
  IonList,
  IonListHeader,
  IonNote,
  IonPage,
  IonSegment,
  IonSegmentButton,
  IonSelect,
  IonSelectOption,
  IonTextarea,
  IonToggle,
  IonTitle,
  IonToolbar,
  useIonAlert,
  useIonToast,
} from '@ionic/react';
import { addOutline, cloudDownloadOutline, cloudUploadOutline, printOutline, refreshOutline, trashOutline } from 'ionicons/icons';
import { printReceipts } from '../components/Receipt';
import { useTheme } from '../theme/useTheme';
import AccountSection from '../components/AccountSection';
import CategoryManager from '../components/CategoryManager';
import { useSync } from '../components/ServerGate';
import { ThemeChoice } from '../theme/theme';
import { demoData, emptyData, useStore } from '../data/store';
import { AppData, FeeRate, FISCAL_CATEGORIES, Settings } from '../data/types';
import { currentYear, downloadFile, euros, uid } from '../data/utils';

const SettingsPage: React.FC = () => {
  const store = useStore();
  const { settings, members, updateSettings, replaceAll } = store;
  const [form, setForm] = useState(settings);
  const fileRef = useRef<HTMLInputElement>(null);
  const [presentAlert] = useIonAlert();
  const [presentToast] = useIonToast();
  const theme = useTheme();
  const sync = useSync();

  useEffect(() => setForm(settings), [settings]);

  const ratesOk = form.feeRates.every((r) => r.label.trim() !== '' && r.amount > 0);
  const dirty = JSON.stringify(form) !== JSON.stringify(settings);
  const setRate = (id: string, patch: Partial<FeeRate>) =>
    setForm({ ...form, feeRates: form.feeRates.map((r) => (r.id === id ? { ...r, ...patch } : r)) });
  const addRate = () => setForm({ ...form, feeRates: [...form.feeRates, { id: uid(), label: '', amount: 0 }] });
  const removeRate = (id: string) => {
    const used = members.filter((m) => m.feeRateId === id).length;
    const doRemove = () => setForm((f) => ({ ...f, feeRates: f.feeRates.filter((r) => r.id !== id) }));
    if (!used) return doRemove();
    presentAlert({
      header: 'Supprimer ce tarif ?',
      message: `${used} membre(s) utilisent ce tarif ; ils passeront au tarif par défaut.`,
      buttons: [{ text: 'Annuler', role: 'cancel' }, { text: 'Supprimer', role: 'destructive', handler: doRemove }],
    });
  };
  const field = <K extends keyof Settings>(k: K) => (e: CustomEvent<{ value?: string | null }>) =>
    setForm({ ...form, [k]: e.detail.value ?? '' });

  // Impression groupée des reçus d'une année
  const receiptYears = [...new Set(store.subscriptions.map((s) => s.year))].sort((a, b) => b - a);
  const [printYear, setPrintYear] = useState<number>(receiptYears[0] ?? currentYear());
  const printYearReceipts = () => {
    const subs = store.subscriptions
      .filter((s) => s.year === printYear)
      .sort((a, b) => (a.receiptNumber ?? '').localeCompare(b.receiptNumber ?? ''));
    if (!subs.length) return toast(`Aucune cotisation pour ${printYear}`, 'warning');
    const docs = subs.map((sub) => ({ sub, member: store.members.find((m) => m.id === sub.memberId), settings }));
    if (!printReceipts(docs, `Reçus de cotisation ${printYear}`)) toast("L'impression n'est pas disponible ici", 'warning');
  };
  const toast = (message: string, color = 'success') =>
    presentToast({ message, duration: 2000, color, position: 'top' });

  const save = () => {
    updateSettings({
      ...form,
      assoName: form.assoName.trim() || 'Mon Association',
      feeRates: form.feeRates.map((r) => ({ ...r, label: r.label.trim() })),
      defaultFee: form.feeRates[0]?.amount ?? form.defaultFee,
    });
    toast('Paramètres enregistrés');
  };

  const exportJson = () => {
    const data: AppData = {
      settings: store.settings,
      members: store.members,
      subscriptions: store.subscriptions,
      events: store.events,
      transactions: store.transactions,
      donations: store.donations,
    };
    downloadFile(`sauvegarde-asso-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(data, null, 2), 'application/json');
  };

  const importJson = async (file: File) => {
    try {
      const data = JSON.parse(await file.text()) as AppData;
      if (!Array.isArray(data.members) || !Array.isArray(data.transactions)) throw new Error('format');
      presentAlert({
        header: 'Restaurer la sauvegarde ?',
        message: `${data.members.length} membres, ${data.transactions.length} opérations. Les données actuelles seront remplacées.`,
        buttons: [
          { text: 'Annuler', role: 'cancel' },
          { text: 'Restaurer', handler: () => { replaceAll(data); toast('Sauvegarde restaurée'); } },
        ],
      });
    } catch {
      toast('Fichier de sauvegarde invalide', 'danger');
    }
  };

  const confirmReset = (demo: boolean) =>
    presentAlert({
      header: demo ? 'Charger les données de démo ?' : 'Tout effacer ?',
      message: 'Toutes les données actuelles seront définitivement perdues. Pensez à exporter une sauvegarde.',
      buttons: [
        { text: 'Annuler', role: 'cancel' },
        { text: demo ? 'Charger' : 'Effacer', role: 'destructive', handler: () => replaceAll(demo ? demoData() : emptyData()) },
      ],
    });

  return (
    <IonPage>
      <IonHeader>
        <IonToolbar color="primary">
          <IonTitle>Réglages</IonTitle>
        </IonToolbar>
      </IonHeader>
      <IonContent>
        <IonList inset>
          <IonListHeader><IonLabel>Apparence</IonLabel></IonListHeader>
          <IonItem lines="none">
            <IonSegment value={theme.choice} onIonChange={(e) => theme.setTheme(e.detail.value as ThemeChoice)}>
              <IonSegmentButton value="system"><IonLabel>Auto</IonLabel></IonSegmentButton>
              <IonSegmentButton value="light"><IonLabel>Clair</IonLabel></IonSegmentButton>
              <IonSegmentButton value="dark"><IonLabel>Sombre</IonLabel></IonSegmentButton>
            </IonSegment>
          </IonItem>
        </IonList>
        <IonNote className="ion-padding-horizontal" style={{ display: 'block' }}>
          « Auto » suit le réglage de l'appareil (clair le jour, sombre la nuit selon votre téléphone ou ordinateur). Le choix est mémorisé sur cet appareil.
        </IonNote>

        <IonList inset>
          <IonListHeader><IonLabel>Association</IonLabel></IonListHeader>
          <IonItem>
            <IonInput label="Nom de l'association" labelPlacement="stacked" value={form.assoName} onIonInput={(e) => setForm({ ...form, assoName: e.detail.value ?? '' })} />
          </IonItem>
          <IonItem>
            <IonInput label="Solde initial du compte (€)" labelPlacement="stacked" type="number" step="0.01" value={form.openingBalance} onIonInput={(e) => setForm({ ...form, openingBalance: Number(e.detail.value) || 0 })} />
          </IonItem>
        </IonList>
        <IonList inset>
          <IonListHeader>
            <IonLabel>Tarifs de cotisation</IonLabel>
            <IonButton size="small" onClick={addRate}>
              <IonIcon icon={addOutline} slot="start" /> Ajouter
            </IonButton>
          </IonListHeader>
          {form.feeRates.map((r, i) => (
            <IonItem key={r.id} className="fee-rate">
              <IonInput
                label={i === 0 ? 'Libellé (tarif par défaut)' : 'Libellé'}
                labelPlacement="stacked"
                placeholder="ex. Réduit, Famille…"
                value={r.label}
                onIonInput={(e) => setRate(r.id, { label: e.detail.value ?? '' })}
              />
              <IonInput
                className="fee-amount"
                label="Montant (€)"
                labelPlacement="stacked"
                type="number"
                inputmode="decimal"
                min="0"
                step="0.01"
                value={r.amount}
                onIonInput={(e) => setRate(r.id, { amount: Number(e.detail.value) || 0 })}
              />
              <IonButton
                slot="end"
                fill="clear"
                color="danger"
                aria-label={`Supprimer le tarif ${r.label}`}
                disabled={form.feeRates.length === 1}
                onClick={() => removeRate(r.id)}
              >
                <IonIcon slot="icon-only" icon={trashOutline} />
              </IonButton>
            </IonItem>
          ))}
        </IonList>
        <IonNote className="ion-padding-horizontal" style={{ display: 'block' }}>
          Le premier tarif est proposé par défaut. Chaque membre peut avoir son propre tarif (fiche du membre). Modifier un tarif ne change pas les cotisations déjà enregistrées.
        </IonNote>

        <CategoryManager />

        <IonList inset>
          <IonListHeader><IonLabel>Reçus de cotisation</IonLabel></IonListHeader>
          <IonItem>
            <IonInput label="Adresse du siège" labelPlacement="stacked" value={form.assoAddress} onIonInput={field('assoAddress')} />
          </IonItem>
          <IonItem>
            <IonInput label="N° RNA ou SIRET" labelPlacement="stacked" placeholder="W691234567" value={form.assoRegistration} onIonInput={field('assoRegistration')} />
          </IonItem>
          <IonItem>
            <IonInput label="E-mail de contact" labelPlacement="stacked" type="email" value={form.assoEmail} onIonInput={field('assoEmail')} />
          </IonItem>
          <IonItem>
            <IonInput label="Signataire" labelPlacement="stacked" placeholder="Prénom Nom" value={form.signatoryName} onIonInput={field('signatoryName')} />
          </IonItem>
          <IonItem>
            <IonInput label="Fonction du signataire" labelPlacement="stacked" value={form.signatoryTitle} onIonInput={field('signatoryTitle')} />
          </IonItem>
          <IonItem>
            <IonTextarea label="Mention en bas de reçu (facultatif)" labelPlacement="stacked" autoGrow value={form.receiptNote} onIonInput={field('receiptNote')} />
          </IonItem>
        </IonList>
        <IonList inset>
          <IonListHeader><IonLabel>Reçus fiscaux (dons)</IonLabel></IonListHeader>
          <IonItem>
            <IonToggle checked={form.fiscalEnabled} onIonChange={(e) => setForm({ ...form, fiscalEnabled: e.detail.checked })}>
              <IonLabel className="ion-text-wrap">
                L'association peut délivrer des reçus fiscaux
                <p>Organisme d'intérêt général ou reconnu d'utilité publique (art. 200 et 238 bis du CGI)</p>
              </IonLabel>
            </IonToggle>
          </IonItem>
          <IonItem>
            <IonTextarea label="Objet de l'association" labelPlacement="stacked" autoGrow placeholder="Tel qu'il figure dans les statuts" value={form.assoPurpose} onIonInput={field('assoPurpose')} />
          </IonItem>
          <IonItem>
            <IonSelect label="Catégorie" labelPlacement="stacked" interface="action-sheet" value={form.fiscalCategory} onIonChange={(e) => setForm({ ...form, fiscalCategory: e.detail.value })}>
              {FISCAL_CATEGORIES.map((c) => <IonSelectOption key={c} value={c}>{c}</IonSelectOption>)}
            </IonSelect>
          </IonItem>
          {form.fiscalCategory === 'Autre organisme' && (
            <IonItem>
              <IonInput label="Précisez" labelPlacement="stacked" value={form.fiscalCategoryOther} onIonInput={field('fiscalCategoryOther')} />
            </IonItem>
          )}
        </IonList>
        <IonNote className="ion-padding-horizontal" style={{ display: 'block' }}>
          Délivrer un reçu fiscal sans y être habilité expose l'association à une amende fiscale. En cas de doute,
          vous pouvez interroger l'administration fiscale (procédure de rescrit).
        </IonNote>
        <div className="ion-padding">
          <IonButton expand="block" disabled={!dirty || !ratesOk} onClick={save}>Enregistrer</IonButton>
        </div>

        <IonList inset>
          <IonListHeader><IonLabel>Impression groupée</IonLabel></IonListHeader>
          <IonItem>
            <IonSelect label="Année" value={printYear} onIonChange={(e) => setPrintYear(e.detail.value)}>
              {(receiptYears.length ? receiptYears : [currentYear()]).map((y) => (
                <IonSelectOption key={y} value={y}>{y}</IonSelectOption>
              ))}
            </IonSelect>
          </IonItem>
          <IonItem button detail={false} onClick={printYearReceipts}>
            <IonIcon icon={printOutline} slot="start" color="primary" />
            <IonLabel>
              Imprimer tous les reçus {printYear}
              <p>{store.subscriptions.filter((s) => s.year === printYear).length} reçu(s), un par page</p>
            </IonLabel>
          </IonItem>
        </IonList>

        <AccountSection />

        <IonList inset>
          <IonListHeader><IonLabel>Données</IonLabel></IonListHeader>
          <IonItem button onClick={exportJson} detail={false}>
            <IonIcon icon={cloudDownloadOutline} slot="start" color="primary" />
            <IonLabel>Exporter une sauvegarde (JSON)</IonLabel>
          </IonItem>
          <IonItem button onClick={() => fileRef.current?.click()} detail={false}>
            <IonIcon icon={cloudUploadOutline} slot="start" color="primary" />
            <IonLabel>Restaurer une sauvegarde</IonLabel>
          </IonItem>
          <IonItem button onClick={() => confirmReset(true)} detail={false}>
            <IonIcon icon={refreshOutline} slot="start" color="medium" />
            <IonLabel>Charger les données de démonstration</IonLabel>
          </IonItem>
          <IonItem button onClick={() => confirmReset(false)} detail={false}>
            <IonIcon icon={trashOutline} slot="start" color="danger" />
            <IonLabel color="danger">Effacer toutes les données</IonLabel>
          </IonItem>
        </IonList>
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) importJson(f);
            e.target.value = '';
          }}
        />

        <IonNote className="ion-padding" style={{ display: 'block' }}>
          {sync.mode === 'server' ? 'Données enregistrées sur le serveur.' : 'Données enregistrées dans ce navigateur.'}{' '}
          {store.members.length} membres ·{' '}
          {store.events.length} événements · {store.transactions.length} opérations · solde {euros(store.balance)}.
        </IonNote>
      </IonContent>
    </IonPage>
  );
};

export default SettingsPage;
