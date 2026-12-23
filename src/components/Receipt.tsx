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
import { Member, Settings, Subscription } from '../data/types';
import { euros, eurosInWords, formatDate } from '../data/utils';
import { LOGO_SRC } from '../assets/logo';
import { memberContactEmail, memberDisplayName, representedBy } from '../data/member';

interface DocProps {
  sub: Subscription;
  member?: Member;
  settings: Settings;
}

/* Styles du reçu : utilisés à l'écran et pour l'impression (document autonome). */
export const RECEIPT_CSS = `
.rc{font-family:Georgia,'Times New Roman',serif;color:#1a1a1a;background:#fff;max-width:680px;margin:0 auto;padding:40px 44px;line-height:1.5;font-size:15px}
.rc-head{display:flex;justify-content:space-between;gap:24px;flex-wrap:wrap;border-bottom:2px solid #00939c;padding-bottom:16px}
.rc-logo{display:block;height:64px;width:auto;margin:0 0 8px}
.rc-asso{font-size:17px;font-weight:700;color:#00939c;margin:0 0 4px}
.rc-small{font-size:13px;color:#555;margin:0}
.rc-num{text-align:right}
.rc-num strong{display:block;font-size:13px;letter-spacing:.02em;color:#555;font-weight:400}
.rc-num span{font-size:18px;font-weight:700;font-variant-numeric:tabular-nums}
.rc h1{font-size:24px;text-align:center;margin:28px 0 24px;font-weight:700}
.rc-body p{margin:0 0 12px}
.rc-amount{border:1px solid #cfd8d3;background:#f3f7f5;border-radius:6px;padding:14px 18px;margin:18px 0}
.rc-amount b{font-size:22px;font-variant-numeric:tabular-nums}
.rc-amount em{display:block;font-size:14px;color:#333}
.rc-table{width:100%;border-collapse:collapse;margin:8px 0 20px;font-size:14px}
.rc-table td{padding:6px 0;border-bottom:1px solid #e5e5e5}
.rc-table td:first-child{color:#555;width:45%}
.rc-sign{margin-top:32px;display:flex;justify-content:flex-end}
.rc-sign div{text-align:center;min-width:220px}
.rc-line{height:56px;border-bottom:1px solid #999;margin:8px 0 4px}
.rc-note{margin-top:28px;font-size:12px;color:#666;border-top:1px solid #e5e5e5;padding-top:10px}
@media screen and (max-width:520px){.rc{padding:24px 20px;font-size:14px}.rc-num{text-align:left}.rc h1{font-size:21px}.rc-sign div{min-width:0;width:100%}}
@media print{.rc{padding:0}@page{margin:18mm}}
`;

/** Le reçu lui-même : uniquement du HTML statique, imprimable tel quel. */
export const ReceiptDocument: React.FC<DocProps> = ({ sub, member, settings }) => {
  const name = member ? memberDisplayName(member) : 'Membre supprimé';
  const rep = member ? representedBy(member) : '';
  const end = new Date(sub.year, 11, 31).toISOString().slice(0, 10);
  return (
    <div className="rc">
      <div className="rc-head">
        <div>
          <img className="rc-logo" src={LOGO_SRC} alt="" />
          <p className="rc-asso">{settings.assoName}</p>
          {settings.assoAddress && <p className="rc-small">{settings.assoAddress}</p>}
          {settings.assoRegistration && <p className="rc-small">{settings.assoRegistration}</p>}
          {settings.assoEmail && <p className="rc-small">{settings.assoEmail}</p>}
        </div>
        <div className="rc-num">
          <strong>Reçu n°</strong>
          <span>{sub.receiptNumber ?? '—'}</span>
          <p className="rc-small">Émis le {formatDate(sub.date)}</p>
        </div>
      </div>

      <h1>Reçu de cotisation {sub.year}</h1>

      <div className="rc-body">
        <p>
          {settings.assoName} certifie avoir reçu de <strong>{name}</strong>
          {member?.address ? `, demeurant ${member.address},` : ''} le règlement de sa cotisation
          annuelle de membre pour l'année {sub.year}.
        </p>
        <div className="rc-amount">
          <b>{euros(sub.amount)}</b>
          <em>Soit {eurosInWords(sub.amount)}.</em>
        </div>
        <table className="rc-table">
          <tbody>
            <tr><td>Adhérent</td><td>{name}{rep && <><br /><small>{rep[0].toUpperCase() + rep.slice(1)}</small></>}</td></tr>
            {member?.siret && <tr><td>SIRET</td><td>{member.siret}</td></tr>}
            {member && memberContactEmail(member) && <tr><td>E-mail</td><td>{memberContactEmail(member)}</td></tr>}
            {sub.rateLabel && <tr><td>Tarif</td><td>{sub.rateLabel}</td></tr>}
            <tr><td>Période couverte</td><td>du {formatDate(`${sub.year}-01-01`)} au {formatDate(end)}</td></tr>
            <tr><td>Date du paiement</td><td>{formatDate(sub.date)}</td></tr>
            <tr><td>Moyen de paiement</td><td>{sub.method}</td></tr>
          </tbody>
        </table>
        <p>Ce reçu atteste du paiement de la cotisation et de la qualité de membre de l'association pour la période indiquée.</p>
      </div>

      <div className="rc-sign">
        <div>
          <p className="rc-small">Fait le {formatDate(sub.date)}</p>
          <div className="rc-line" />
          <p className="rc-small">
            {settings.signatoryName || 'Signature'}
            {settings.signatoryTitle ? `, ${settings.signatoryTitle}` : ''}
          </p>
        </div>
      </div>

      {settings.receiptNote && <p className="rc-note">{settings.receiptNote}</p>}
    </div>
  );
};

/** Version texte, pour copier dans un e-mail ou un message. */
export const receiptText = ({ sub, member, settings }: DocProps): string => {
  const name = member ? memberDisplayName(member) : 'Membre supprimé';
  const rep = member ? representedBy(member) : '';
  return [
    `${settings.assoName.toUpperCase()}`,
    settings.assoAddress,
    settings.assoRegistration,
    '',
    `REÇU DE COTISATION ${sub.year} — n° ${sub.receiptNumber ?? ''}`,
    '',
    `${settings.assoName} certifie avoir reçu de ${name}${rep ? `, ${rep},` : ''} la somme de ${euros(sub.amount)} (${eurosInWords(sub.amount)}) au titre de sa cotisation annuelle ${sub.year}.`,
    '',
    ...(sub.rateLabel ? [`Tarif : ${sub.rateLabel}`] : []),
    `Date du paiement : ${formatDate(sub.date)}`,
    `Moyen de paiement : ${sub.method}`,
    '',
    `${settings.signatoryName}${settings.signatoryTitle ? `, ${settings.signatoryTitle}` : ''}`,
    settings.receiptNote,
  ]
    .filter((l, i, arr) => l !== undefined && !(l === '' && arr[i - 1] === ''))
    .join('\n')
    .trim();
};

/** Imprime (ou enregistre en PDF) des documents HTML via une iframe cachée, un par page. */
export const printHtml = (bodies: string[], title: string, css: string): boolean => {
  const body = bodies.map((b, i) => `<div style="${i ? 'page-break-before:always' : ''}">${b}</div>`).join('');
  const html = `<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><title>${title.replace(/</g, '&lt;')}</title><style>body{margin:0}${css}</style></head><body>${body}</body></html>`;
  const frame = document.createElement('iframe');
  frame.style.cssText = 'position:fixed;width:0;height:0;border:0;right:0;bottom:0';
  document.body.appendChild(frame);
  const w = frame.contentWindow;
  if (!w) return false;
  w.document.open();
  w.document.write(html);
  w.document.close();
  const print = () => {
    try {
      w.focus();
      w.print();
    } catch {
      frame.remove();
      return false;
    }
    setTimeout(() => frame.remove(), 60_000);
    return true;
  };
  // attendre le chargement des images (logo) pour qu'elles figurent sur le papier
  const pending = [...w.document.images].filter((img) => !img.complete);
  if (!pending.length) return print();
  Promise.race([
    Promise.all(pending.map((img) => new Promise((r) => { img.onload = img.onerror = r; }))),
    new Promise((r) => setTimeout(r, 3000)),
  ]).then(print);
  return true;
};

export const printReceipts = (docs: DocProps[], title: string): boolean =>
  printHtml(docs.map((d) => renderToStaticMarkup(<ReceiptDocument {...d} />)), title, RECEIPT_CSS);

interface ModalProps extends Partial<DocProps> {
  isOpen: boolean;
  onClose: () => void;
  /** Si fourni : bouton « Changer de membre » (depuis la trésorerie). */
  onChangeMember?: () => void;
  settings: Settings;
}

const ReceiptModal: React.FC<ModalProps> = ({ isOpen, onClose, sub, member, settings, onChangeMember }) => {
  const [presentToast] = useIonToast();
  const text = useMemo(() => (sub ? receiptText({ sub, member, settings }) : ''), [sub, member, settings]);

  const toast = (message: string, color = 'success') => presentToast({ message, duration: 2000, color, position: 'top' });

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      toast('Reçu copié dans le presse-papiers');
    } catch {
      toast('Copie impossible sur cet appareil', 'danger');
    }
  };

  const mailHref =
    sub && member && memberContactEmail(member)
      ? `mailto:${memberContactEmail(member)}?subject=${encodeURIComponent(`Reçu de cotisation ${sub.year} – ${settings.assoName}`)}&body=${encodeURIComponent(text)}`
      : undefined;

  return (
    <IonModal isOpen={isOpen} onDidDismiss={onClose}>
      <IonHeader>
        <IonToolbar>
          <IonButtons slot="start">
            <IonButton onClick={onClose}>Fermer</IonButton>
          </IonButtons>
          <IonTitle>Reçu {sub?.receiptNumber}</IonTitle>
          {onChangeMember && (
            <IonButtons slot="end">
              <IonButton onClick={onChangeMember}>Changer de membre</IonButton>
            </IonButtons>
          )}
        </IonToolbar>
      </IonHeader>
      <IonContent className="paper-backdrop">
        <style>{RECEIPT_CSS}</style>
        {sub && (
          <div style={{ padding: 12 }}>
            <div style={{ boxShadow: '0 2px 12px rgba(0,0,0,.12)', borderRadius: 4, overflow: 'hidden' }}>
              <ReceiptDocument sub={sub} member={member} settings={settings} />
            </div>
          </div>
        )}
      </IonContent>
      <IonFooter>
        <IonToolbar>
          <IonButtons style={{ justifyContent: 'space-around', width: '100%' }}>
            <IonButton
              onClick={() => sub && !printReceipts([{ sub, member, settings }], `Reçu ${sub.receiptNumber}`) && toast("L'impression n'est pas disponible ici", 'warning')}
            >
              <IonIcon slot="start" icon={printOutline} /> Imprimer / PDF
            </IonButton>
            <IonButton onClick={copy}>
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

export default ReceiptModal;
