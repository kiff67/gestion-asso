import { useEffect, useState } from 'react';
import { IonInput, IonItem, IonList, IonNote, IonSelect, IonSelectOption } from '@ionic/react';
import FormModal from './FormModal';
import { PAYMENT_METHODS, PaymentMethod, Subscription } from '../data/types';
import { currentYear, euros, today } from '../data/utils';

const OTHER = '__autre__';
import { useStore } from '../data/store';

interface Props {
  isOpen: boolean;
  memberId: string;
  onClose: () => void;
  onCreated?: (s: Subscription) => void;
}

const SubscriptionForm: React.FC<Props> = ({ isOpen, memberId, onClose, onCreated }) => {
  const { settings, addSubscription, subscriptions, members } = useStore();
  const rates = settings.feeRates;
  const member = members.find((m) => m.id === memberId);
  const defaultRate = rates.find((r) => r.id === member?.feeRateId) ?? rates[0];
  const [year, setYear] = useState(currentYear());
  const [rateId, setRateId] = useState<string>(defaultRate?.id ?? OTHER);
  const [amount, setAmount] = useState(defaultRate?.amount ?? 0);
  const [date, setDate] = useState(today());
  const [method, setMethod] = useState<PaymentMethod>('Virement');

  useEffect(() => {
    if (isOpen) {
      setYear(currentYear());
      setRateId(defaultRate?.id ?? OTHER);
      setAmount(defaultRate?.amount ?? 0);
      setDate(today());
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  const rate = rates.find((r) => r.id === rateId);
  const chooseRate = (id: string) => {
    setRateId(id);
    const r = rates.find((x) => x.id === id);
    if (r) setAmount(r.amount);
  };

  const alreadyPaid = subscriptions.some((s) => s.memberId === memberId && s.year === year);
  const canSave = amount > 0 && year > 1900 && !!date && !alreadyPaid;

  return (
    <FormModal
      isOpen={isOpen}
      title="Enregistrer une cotisation"
      onClose={onClose}
      canSave={canSave}
      onSave={() => {
        const sub = addSubscription({ memberId, year, amount, date, method, rateLabel: rate?.label });
        onClose();
        onCreated?.(sub);
      }}
    >
      <IonList inset>
        <IonItem>
          <IonInput label="Année" labelPlacement="stacked" type="number" value={year} onIonInput={(e) => setYear(Number(e.detail.value))} />
        </IonItem>
        <IonItem>
          <IonSelect label="Tarif" interface="action-sheet" value={rateId} onIonChange={(e) => chooseRate(e.detail.value)}>
            {rates.map((r) => (
              <IonSelectOption key={r.id} value={r.id}>{r.label} – {euros(r.amount)}</IonSelectOption>
            ))}
            <IonSelectOption value={OTHER}>Autre montant</IonSelectOption>
          </IonSelect>
        </IonItem>
        <IonItem>
          <IonInput
            label="Montant (€)"
            labelPlacement="stacked"
            type="number"
            inputmode="decimal"
            min="0"
            step="0.01"
            value={amount}
            onIonInput={(e) => {
              const v = Number(e.detail.value);
              setAmount(v);
              // un montant saisi à la main qui ne correspond plus au tarif → « Autre montant »
              if (rate && v !== rate.amount) setRateId(OTHER);
            }}
          />
        </IonItem>
        <IonItem>
          <IonInput label="Date de paiement" labelPlacement="stacked" type="date" value={date} onIonInput={(e) => setDate(e.detail.value ?? '')} />
        </IonItem>
        <IonItem>
          <IonSelect label="Moyen de paiement" value={method} onIonChange={(e) => setMethod(e.detail.value)}>
            {PAYMENT_METHODS.map((p) => (
              <IonSelectOption key={p} value={p}>{p}</IonSelectOption>
            ))}
          </IonSelect>
        </IonItem>
      </IonList>
      {alreadyPaid && (
        <IonNote color="danger" className="ion-padding-horizontal">
          Une cotisation est déjà enregistrée pour {year}.
        </IonNote>
      )}
      <IonNote className="ion-padding-horizontal" style={{ display: 'block', marginTop: 8 }}>
        Une recette sera automatiquement ajoutée à la trésorerie et un reçu numéroté sera généré.
      </IonNote>
    </FormModal>
  );
};

export default SubscriptionForm;
