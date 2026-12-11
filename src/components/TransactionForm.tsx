import { useEffect, useState } from 'react';
import { IonInput, IonItem, IonList, IonSegment, IonSegmentButton, IonLabel, IonSelect, IonSelectOption } from '@ionic/react';
import FormModal from './FormModal';
import { CATEGORIES, Category, Transaction, TransactionType } from '../data/types';
import { today, uid } from '../data/utils';
import { useStore } from '../data/store';

const blank = (): Transaction => ({
  id: uid(),
  type: 'dépense',
  label: '',
  amount: 0,
  date: today(),
  category: 'Autre',
});

interface Props {
  isOpen: boolean;
  transaction?: Transaction;
  onClose: () => void;
}

const TransactionForm: React.FC<Props> = ({ isOpen, transaction, onClose }) => {
  const { saveTransaction } = useStore();
  const [t, setT] = useState<Transaction>(blank);

  useEffect(() => {
    if (isOpen) setT(transaction ? { ...transaction } : blank());
  }, [isOpen, transaction]);

  const set = <K extends keyof Transaction>(k: K, v: Transaction[K]) => setT((p) => ({ ...p, [k]: v }));
  const canSave = t.label.trim() !== '' && t.amount > 0 && !!t.date;

  return (
    <FormModal
      isOpen={isOpen}
      title={transaction ? "Modifier l'opération" : 'Nouvelle opération'}
      onClose={onClose}
      canSave={canSave}
      onSave={() => {
        saveTransaction({ ...t, label: t.label.trim(), amount: Math.round(t.amount * 100) / 100 });
        onClose();
      }}
    >
      <IonSegment value={t.type} onIonChange={(e) => set('type', e.detail.value as TransactionType)}>
        <IonSegmentButton value="recette">
          <IonLabel>Recette</IonLabel>
        </IonSegmentButton>
        <IonSegmentButton value="dépense">
          <IonLabel>Dépense</IonLabel>
        </IonSegmentButton>
      </IonSegment>
      <IonList inset>
        <IonItem>
          <IonInput label="Libellé *" labelPlacement="stacked" value={t.label} onIonInput={(e) => set('label', e.detail.value ?? '')} />
        </IonItem>
        <IonItem>
          <IonInput
            label="Montant (€) *"
            labelPlacement="stacked"
            type="number"
            inputmode="decimal"
            min="0"
            step="0.01"
            value={t.amount || ''}
            onIonInput={(e) => set('amount', Number(e.detail.value) || 0)}
          />
        </IonItem>
        <IonItem>
          <IonInput label="Date" labelPlacement="stacked" type="date" value={t.date} onIonInput={(e) => set('date', e.detail.value ?? '')} />
        </IonItem>
        <IonItem>
          <IonSelect label="Catégorie" value={t.category} onIonChange={(e) => set('category', e.detail.value as Category)}>
            {CATEGORIES.map((c) => (
              <IonSelectOption key={c} value={c}>{c}</IonSelectOption>
            ))}
          </IonSelect>
        </IonItem>
      </IonList>
    </FormModal>
  );
};

export default TransactionForm;
