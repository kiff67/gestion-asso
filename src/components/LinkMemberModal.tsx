import { useEffect, useMemo, useState } from 'react';
import {
  IonButton,
  IonButtons,
  IonContent,
  IonFooter,
  IonHeader,
  IonIcon,
  IonItem,
  IonLabel,
  IonList,
  IonModal,
  IonNote,
  IonRadio,
  IonRadioGroup,
  IonSearchbar,
  IonSelect,
  IonSelectOption,
  IonTitle,
  IonToolbar,
  useIonAlert,
} from '@ionic/react';
import { businessOutline, personOutline, sparklesOutline, unlinkOutline, warningOutline } from 'ionicons/icons';
import { useStore } from '../data/store';
import { PAYMENT_METHODS, PaymentMethod, Subscription, Transaction } from '../data/types';
import { compareMembers, isCompany, memberDisplayName, memberSearchText } from '../data/member';
import { guessMember } from '../data/bankImport';
import { euros, formatDate, normalize } from '../data/utils';

interface Props {
  isOpen: boolean;
  /** Recette à rattacher, ou recette déjà liée à une cotisation (changement de membre). */
  transaction?: Transaction;
  onClose: () => void;
  onDone?: (message: string) => void;
}

/** Rattache une recette « Cotisations » à un membre (création de la cotisation et de son reçu), ou corrige le membre. */
const LinkMemberModal: React.FC<Props> = ({ isOpen, transaction: tx, onClose, onDone }) => {
  const { members, subscriptions, settings, linkSubscription, changeSubscriptionMember, unlinkSubscription } = useStore();
  const [presentAlert] = useIonAlert();
  const sub: Subscription | undefined = tx?.subscriptionId ? subscriptions.find((s) => s.id === tx.subscriptionId) : undefined;

  const [query, setQuery] = useState('');
  const [memberId, setMemberId] = useState<string>('');
  const [year, setYear] = useState(new Date().getFullYear());
  const [method, setMethod] = useState<PaymentMethod>('Virement');

  const suggested = useMemo(
    () => (tx && !sub ? guessMember({ date: tx.date, label: `${tx.label} ${tx.note ?? ''}`, amount: tx.amount, ref: '' }, members) : undefined),
    [tx, sub, members],
  );

  useEffect(() => {
    if (!isOpen || !tx) return;
    setQuery('');
    setMemberId(sub?.memberId ?? suggested?.id ?? '');
    setYear(sub?.year ?? Number(tx.date.slice(0, 4)));
    setMethod(sub?.method ?? 'Virement');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, tx?.id]);

  const q = normalize(query.trim());
  const list = useMemo(() => {
    const sorted = [...members].sort((a, b) => Number(b.active) - Number(a.active) || compareMembers(a, b));
    const filtered = q ? sorted.filter((m) => q.split(/\s+/).every((w) => memberSearchText(m).includes(w))) : sorted;
    // le membre choisi et la suggestion restent visibles en tête
    const top = [suggested, members.find((m) => m.id === memberId)].filter(
      (m, i, a): m is NonNullable<typeof m> => !!m && a.findIndex((x) => x?.id === m.id) === i,
    );
    return [...top, ...filtered.filter((m) => !top.some((t) => t.id === m.id))];
  }, [members, q, suggested, memberId]);

  if (!tx) return null;

  const member = members.find((m) => m.id === memberId);
  const rate = settings.feeRates.find((r) => r.id === member?.feeRateId);
  const duplicate = subscriptions.find((s) => s.memberId === memberId && s.year === year && s.id !== sub?.id);
  const txYear = Number(tx.date.slice(0, 4));
  const years = [txYear - 1, txYear, txYear + 1];
  const unchanged = !!sub && sub.memberId === memberId && sub.year === year && sub.method === method;

  const save = () => {
    if (!member) return;
    const link = { memberId, year, method, rateLabel: rate?.label ?? sub?.rateLabel };
    if (sub) {
      changeSubscriptionMember(sub.id, link);
      onDone?.(`Cotisation rattachée à ${memberDisplayName(member)} (reçu ${sub.receiptNumber ?? ''} conservé)`);
    } else {
      linkSubscription(tx.id, link);
      onDone?.(`Cotisation ${year} de ${memberDisplayName(member)} enregistrée, reçu créé`);
    }
    onClose();
  };

  const detach = () =>
    presentAlert({
      header: 'Détacher la cotisation ?',
      message: `La cotisation ${sub?.year} et son reçu ${sub?.receiptNumber ?? ''} sont supprimés. La recette de ${euros(tx.amount)} reste dans la trésorerie, non rattachée.`,
      buttons: [
        { text: 'Annuler', role: 'cancel' },
        {
          text: 'Détacher',
          role: 'destructive',
          handler: () => {
            if (sub) unlinkSubscription(sub.id);
            onDone?.('Cotisation détachée du membre');
            onClose();
          },
        },
      ],
    });

  return (
    <IonModal isOpen={isOpen} onDidDismiss={onClose} className="link-member-modal">
      <IonHeader>
        <IonToolbar>
          <IonButtons slot="start">
            <IonButton onClick={onClose}>Annuler</IonButton>
          </IonButtons>
          <IonTitle>{sub ? 'Changer de membre' : 'Rattacher à un membre'}</IonTitle>
          <IonButtons slot="end">
            <IonButton strong disabled={!member || !!duplicate || unchanged} onClick={save}>
              {sub ? 'Enregistrer' : 'Rattacher'}
            </IonButton>
          </IonButtons>
        </IonToolbar>
      </IonHeader>
      <IonContent>
        <div className="link-tx">
          <div>
            <strong>{tx.label}</strong>
            <span>{formatDate(tx.date)}{tx.note ? ` · ${tx.note}` : ''}</span>
          </div>
          <span className="amount in">+{euros(tx.amount)}</span>
        </div>

        <IonList inset>
          <IonItem>
            <IonSelect label="Année de cotisation" value={year} onIonChange={(e) => setYear(e.detail.value)}>
              {years.map((y) => <IonSelectOption key={y} value={y}>{y}</IonSelectOption>)}
            </IonSelect>
          </IonItem>
          <IonItem lines="none">
            <IonSelect label="Moyen de paiement" value={method} onIonChange={(e) => setMethod(e.detail.value)}>
              {PAYMENT_METHODS.map((p) => <IonSelectOption key={p} value={p}>{p}</IonSelectOption>)}
            </IonSelect>
          </IonItem>
        </IonList>

        {duplicate && member && (
          <IonNote color="warning" className="link-warning">
            <IonIcon icon={warningOutline} /> {memberDisplayName(member)} a déjà une cotisation {year} (reçu{' '}
            {duplicate.receiptNumber}, {euros(duplicate.amount)}). Choisissez une autre année ou un autre membre.
          </IonNote>
        )}

        <IonSearchbar placeholder="Chercher un membre" value={query} debounce={100} onIonInput={(e) => setQuery(e.detail.value ?? '')} />
        <IonRadioGroup value={memberId} onIonChange={(e) => setMemberId(e.detail.value)}>
          <IonList inset>
            {list.length === 0 && (
              <IonItem lines="none"><IonLabel color="medium">Aucun membre ne correspond.</IonLabel></IonItem>
            )}
            {list.map((m) => {
              const paid = subscriptions.some((s) => s.memberId === m.id && s.year === year && s.id !== sub?.id);
              return (
                <IonItem key={m.id}>
                  <IonIcon slot="start" icon={isCompany(m) ? businessOutline : personOutline} color={m.active ? 'primary' : 'medium'} />
                  <IonRadio value={m.id} justify="space-between">
                    <IonLabel>
                      {memberDisplayName(m)}
                      {m.id === suggested?.id && (
                        <span className="link-suggest"><IonIcon icon={sparklesOutline} /> suggéré</span>
                      )}
                      <p>
                        {!m.active && 'Inactif · '}
                        {paid ? `Déjà à jour pour ${year}` : `Pas de cotisation ${year}`}
                      </p>
                    </IonLabel>
                  </IonRadio>
                </IonItem>
              );
            })}
          </IonList>
        </IonRadioGroup>
      </IonContent>
      {sub && (
        <IonFooter>
          <IonToolbar>
            <IonButton fill="clear" color="danger" expand="block" onClick={detach}>
              <IonIcon slot="start" icon={unlinkOutline} /> Détacher du membre
            </IonButton>
          </IonToolbar>
        </IonFooter>
      )}
    </IonModal>
  );
};

export default LinkMemberModal;
