import { useMemo } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  IonButton,
  IonButtons,
  IonContent,
  IonFooter,
  IonHeader,
  IonIcon,
  IonModal,
  IonTitle,
  IonToolbar,
  useIonToast,
} from '@ionic/react';
import { copyOutline, mailOutline, printOutline } from 'ionicons/icons';
import { DON_FORMS, DON_METHODS, DON_NATURES, Donation, Settings } from '../data/types';
import { donorLabel } from '../data/store';
import { euros, eurosInWords, formatDate } from '../data/utils';
import { printHtml } from './Receipt';

/** Taux de réduction d'impôt de droit commun (art. 200 et 238 bis du CGI), à titre indicatif. */
export const reductionRate = (d: Pick<Donation, 'donorKind'>) => (d.donorKind === 'entreprise' ? 0.6 : 0.66);

/** Ce qui manque pour pouvoir délivrer un reçu fiscal. */
export const fiscalBlockers = (settings: Settings): string[] => {
  const missing: string[] = [];
  if (!settings.fiscalEnabled) missing.push("l'habilitation à délivrer des reçus fiscaux n'est pas confirmée");
  if (!settings.assoAddress.trim()) missing.push("l'adresse de l'association");
  if (!settings.assoPurpose.trim()) missing.push("l'objet de l'association");
  if (!settings.signatoryName.trim()) missing.push('le nom du signataire');
  return missing;
};

export const FISCAL_CSS = `
.fr{font-family:Georgia,'Times New Roman',serif;color:#1a1a1a;background:#fff;max-width:720px;margin:0 auto;padding:36px 40px;line-height:1.45;font-size:14px;position:relative}
.fr-top{display:flex;justify-content:space-between;gap:16px;align-items:flex-start;border-bottom:2px solid #1a1a1a;padding-bottom:12px}
.fr-top h1{font-size:19px;margin:0 0 2px}
.fr-top p{margin:0;font-size:12.5px;color:#444}
.fr-no{border:1.5px solid #1a1a1a;padding:6px 10px;text-align:center;white-space:nowrap}
.fr-no small{display:block;font-size:11px;color:#444}
.fr-no b{font-size:16px;font-variant-numeric:tabular-nums}
.fr h2{font-size:12.5px;letter-spacing:.03em;background:#1a1a1a;color:#fff;margin:18px 0 8px;padding:4px 8px;font-weight:700;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.fr-row{margin:0 0 4px}
.fr-row span{color:#555}
.fr-sum{border:1.5px solid #1a1a1a;padding:10px 14px;margin:10px 0}
.fr-sum b{font-size:20px;font-variant-numeric:tabular-nums}
.fr-sum em{display:block}
.fr-checks{display:flex;flex-wrap:wrap;gap:4px 18px;margin:4px 0 10px}
.fr-label{font-weight:700;margin:10px 0 2px}
.cb{display:inline-block;width:12px;height:12px;border:1.3px solid #1a1a1a;margin-right:6px;vertical-align:-1px;text-align:center;font:700 10px/10px Arial,sans-serif}
.fr-sign{display:flex;justify-content:flex-end;margin-top:22px}
.fr-sign div{min-width:240px;text-align:center}
.fr-line{height:54px;border-bottom:1px solid #888;margin:6px 0 4px}
.fr-foot{margin-top:18px;font-size:11px;color:#555;border-top:1px solid #ddd;padding-top:8px}
.fr-specimen{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;pointer-events:none;font:700 54px/1 Arial,sans-serif;color:rgba(200,0,0,.18);transform:rotate(-24deg);text-align:center}
@media screen and (max-width:520px){.fr{padding:22px 18px;font-size:13px}.fr-top{flex-direction:column}.fr-sign div{min-width:0;width:100%}}
@media print{.fr{padding:0}@page{margin:15mm}}
`;

const Check: React.FC<{ on: boolean; children: React.ReactNode }> = ({ on, children }) => (
  <span><span className="cb">{on ? 'X' : ''}</span>{children}</span>
);

interface DocProps {
  don: Donation;
  settings: Settings;
  specimen?: boolean;
}

/** Reçu fiscal reprenant les rubriques du modèle Cerfa n° 11580. */
export const FiscalReceiptDocument: React.FC<DocProps> = ({ don, settings, specimen }) => {
  const category = settings.fiscalCategory === 'Autre organisme'
    ? `Autre organisme : ${settings.fiscalCategoryOther}`
    : settings.fiscalCategory;
  const cash = don.nature === 'Numéraire';
  return (
    <div className="fr">
      {specimen && <div className="fr-specimen">SPÉCIMEN<br />non valable</div>}
      <div className="fr-top">
        <div>
          <h1>Reçu au titre des dons à certains organismes d'intérêt général</h1>
          <p>Articles 200, 238 bis et 978 du code général des impôts — modèle Cerfa n° 11580</p>
        </div>
        <div className="fr-no">
          <small>Numéro d'ordre du reçu</small>
          <b>{don.receiptNumber}</b>
        </div>
      </div>

      <h2>Bénéficiaire des versements</h2>
      <p className="fr-row"><span>Nom ou dénomination : </span><strong>{settings.assoName}</strong></p>
      <p className="fr-row"><span>Adresse : </span>{settings.assoAddress || '—'}</p>
      {settings.assoRegistration && <p className="fr-row"><span>Identification : </span>{settings.assoRegistration}</p>}
      <p className="fr-row"><span>Objet : </span>{settings.assoPurpose || '—'}</p>
      <p className="fr-row"><Check on>{category}</Check></p>

      <h2>Donateur</h2>
      <p className="fr-row">
        <span>{don.donorKind === 'entreprise' ? 'Dénomination : ' : 'Nom et prénoms : '}</span>
        <strong>{don.donorKind === 'entreprise' ? don.donorName : `${don.donorName.toUpperCase()} ${don.donorFirstName}`}</strong>
      </p>
      <p className="fr-row"><span>Adresse : </span>{don.donorAddress}</p>
      <p className="fr-row"><span>Code postal : </span>{don.donorPostalCode} <span>  Commune : </span>{don.donorCity}</p>

      <p style={{ marginTop: 14 }}>
        Le bénéficiaire reconnaît avoir reçu au titre des dons et versements ouvrant droit à réduction d'impôt la somme de :
      </p>
      <div className="fr-sum">
        <b>*** {euros(don.amount)} ***</b>
        <em>Somme en toutes lettres : {eurosInWords(don.amount)}</em>
        <span>Date du versement ou du don : {formatDate(don.date)}</span>
      </div>

      <p className="fr-label">
        Le bénéficiaire certifie sur l'honneur que les dons et versements qu'il reçoit ouvrent droit à la réduction d'impôt prévue à l'article :
      </p>
      <div className="fr-checks">
        <Check on={don.donorKind === 'particulier'}>200 du CGI</Check>
        <Check on={don.donorKind === 'entreprise'}>238 bis du CGI</Check>
        <Check on={false}>978 du CGI</Check>
      </div>

      <p className="fr-label">Forme du don :</p>
      <div className="fr-checks">
        {DON_FORMS.map((f) => <Check key={f} on={don.form === f}>{f}</Check>)}
      </div>

      <p className="fr-label">Nature du don :</p>
      <div className="fr-checks">
        {DON_NATURES.map((n) => <Check key={n} on={don.nature === n}>{n}</Check>)}
      </div>
      {!cash && don.description && <p className="fr-row"><span>Description : </span>{don.description}</p>}

      {cash && (
        <>
          <p className="fr-label">En cas de don en numéraire, mode de versement du don :</p>
          <div className="fr-checks">
            {DON_METHODS.map((m) => <Check key={m} on={don.method === m}>{m}</Check>)}
          </div>
        </>
      )}

      <div className="fr-sign">
        <div>
          <p className="fr-row">Date et signature — le {formatDate(don.date)}</p>
          <div className="fr-line" />
          <p className="fr-row">{settings.signatoryName}{settings.signatoryTitle ? `, ${settings.signatoryTitle}` : ''}</p>
        </div>
      </div>

      <p className="fr-foot">
        Reçu à conserver par le donateur et à présenter à l'administration fiscale sur demande.
        {settings.receiptNote ? ` ${settings.receiptNote}` : ''}
      </p>
    </div>
  );
};

export const fiscalReceiptText = (don: Donation, settings: Settings): string =>
  [
    `REÇU AU TITRE DES DONS — n° ${don.receiptNumber}`,
    `(articles 200, 238 bis et 978 du CGI)`,
    '',
    `Bénéficiaire : ${settings.assoName}, ${settings.assoAddress}`,
    `Objet : ${settings.assoPurpose}`,
    '',
    `Donateur : ${donorLabel(don)}, ${don.donorAddress}, ${don.donorPostalCode} ${don.donorCity}`,
    '',
    `Somme reçue : ${euros(don.amount)} (${eurosInWords(don.amount)})`,
    `Date du don : ${formatDate(don.date)}`,
    `Article du CGI : ${don.donorKind === 'entreprise' ? '238 bis' : '200'}`,
    `Forme : ${don.form} — Nature : ${don.nature}${don.nature === 'Numéraire' ? ` — Versement : ${don.method}` : ''}`,
    '',
    `${settings.signatoryName}${settings.signatoryTitle ? `, ${settings.signatoryTitle}` : ''}`,
  ].join('\n');

export const printFiscalReceipts = (dons: Donation[], settings: Settings, title: string): boolean =>
  printHtml(dons.map((don) => renderToStaticMarkup(<FiscalReceiptDocument don={don} settings={settings} />)), title, FISCAL_CSS);

interface ModalProps {
  isOpen: boolean;
  don?: Donation;
  settings: Settings;
  onClose: () => void;
}

const FiscalReceiptModal: React.FC<ModalProps> = ({ isOpen, don, settings, onClose }) => {
  const [presentToast] = useIonToast();
  const blockers = fiscalBlockers(settings);
  const valid = blockers.length === 0;
  const text = useMemo(() => (don ? fiscalReceiptText(don, settings) : ''), [don, settings]);
  const toast = (message: string, color = 'success') => presentToast({ message, duration: 2200, color, position: 'top' });

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      toast('Reçu copié dans le presse-papiers');
    } catch {
      toast('Copie impossible sur cet appareil', 'danger');
    }
  };
  const mailHref =
    don?.donorEmail && valid
      ? `mailto:${don.donorEmail}?subject=${encodeURIComponent(`Reçu fiscal n° ${don.receiptNumber} – ${settings.assoName}`)}&body=${encodeURIComponent(text)}`
      : undefined;

  return (
    <IonModal isOpen={isOpen} onDidDismiss={onClose}>
      <IonHeader>
        <IonToolbar>
          <IonButtons slot="start">
            <IonButton onClick={onClose}>Fermer</IonButton>
          </IonButtons>
          <IonTitle>Reçu fiscal {don?.receiptNumber}</IonTitle>
        </IonToolbar>
      </IonHeader>
      <IonContent style={{ '--background': '#e9eeeb' }}>
        <style>{FISCAL_CSS}</style>
        {don && (
          <div style={{ padding: 12 }}>
            {!valid ? (
              <div style={{ background: '#fff4e5', color: '#6b3d00', borderRadius: 8, padding: '10px 14px', marginBottom: 12, fontSize: 14 }}>
                <strong>Reçu non valable en l'état.</strong> Complétez dans Réglages : {blockers.join(', ')}.
              </div>
            ) : (
              <div style={{ background: '#fff', color: '#1a1a1a', borderRadius: 8, padding: '10px 14px', marginBottom: 12, fontSize: 14 }}>
                Réduction d'impôt pour le donateur, à titre indicatif : <strong>{euros(don.amount * reductionRate(don))}</strong>{' '}
                ({Math.round(reductionRate(don) * 100)} % du don, dans les limites prévues par la loi).
              </div>
            )}
            <div style={{ boxShadow: '0 2px 12px rgba(0,0,0,.12)', borderRadius: 4, overflow: 'hidden' }}>
              <FiscalReceiptDocument don={don} settings={settings} specimen={!valid} />
            </div>
          </div>
        )}
      </IonContent>
      <IonFooter>
        <IonToolbar>
          <IonButtons style={{ justifyContent: 'space-around', width: '100%' }}>
            <IonButton
              disabled={!valid}
              onClick={() => don && !printFiscalReceipts([don], settings, `Reçu fiscal ${don.receiptNumber}`) && toast("L'impression n'est pas disponible ici", 'warning')}
            >
              <IonIcon slot="start" icon={printOutline} /> Imprimer / PDF
            </IonButton>
            <IonButton disabled={!valid} onClick={copy}>
              <IonIcon slot="start" icon={copyOutline} /> Copier
            </IonButton>
            <IonButton href={mailHref} disabled={!mailHref}>
              <IonIcon slot="start" icon={mailOutline} /> E-mail
            </IonButton>
          </IonButtons>
        </IonToolbar>
      </IonFooter>
    </IonModal>
  );
};

export default FiscalReceiptModal;
