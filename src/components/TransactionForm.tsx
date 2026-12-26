import { useEffect, useState } from 'react';
import {
  IonInput,
  IonItem,
  IonList,
  IonSegment,
  IonSegmentButton,
  IonLabel,
  IonSelect,
  IonSelectOption,
  IonNote,
  IonTextarea,
  useIonAlert,
} from '@ionic/react';
import FormModal from './FormModal';
import { CATEGORY_USE_LABEL, Category, CategoryUse, Transaction, TransactionType } from '../data/types';
import { categoriesFor, categoryExists, usableFor } from '../data/categories';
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
  /** Appelé avec l'opération enregistrée. */
  onSaved?: (t: Transaction) => void;
}

const NEW = '__nouvelle__';

const TransactionForm: React.FC<Props> = ({ isOpen, transaction, onClose, onSaved }) => {
  const store = useStore();
  const { saveTransaction, addCategory } = store;
  const [presentAlert] = useIonAlert();
  const [t, setT] = useState<Transaction>(blank);

  useEffect(() => {
    if (isOpen) setT(transaction ? { ...transaction } : blank());
  }, [isOpen, transaction]);

  const set = <K extends keyof Transaction>(k: K, v: Transaction[K]) => setT((p) => ({ ...p, [k]: v }));
  const canSave = t.label.trim() !== '' && t.amount > 0 && !!t.date;
  const options = categoriesFor(store.categories, t.type, t.category);

  const newCategory = (previous: Category) =>
    presentAlert({
      header: 'Nouvelle catégorie',
      message: 'Elle sera proposée pour les prochaines opérations. Vous pourrez la renommer ou la supprimer dans les Réglages.',
      inputs: [{ name: 'name', type: 'text', placeholder: 'ex. Carburant, Fournitures de bureau…', attributes: { maxlength: 40 } }],
      buttons: [
        { text: 'Annuler', role: 'cancel', handler: () => set('category', previous) },
        {
          text: 'Ajouter',
          handler: (v: { name: string }) => {
            const name = (v.name ?? '').trim();
            if (!name) return false;
            if (categoryExists(store, name)) {
              // déjà existante : on la sélectionne simplement
              const all = categoriesFor(store.categories);
              set('category', all.find((c) => c.localeCompare(name, 'fr', { sensitivity: 'base' }) === 0) ?? previous);
              return true;
            }
            // deuxième étape : la catégorie sert-elle aussi à l'autre type d'opération ?
            window.setTimeout(() => presentAlert({
              header: `« ${name} » sert pour…`,
              backdropDismiss: false,
              inputs: (['dépense', 'recette', 'les deux'] as CategoryUse[])
                .filter((u) => usableFor(u, t.type))
                .map((u) => ({ type: 'radio' as const, label: CATEGORY_USE_LABEL[u], value: u, checked: u === t.type })),
              buttons: [
                { text: 'Annuler', role: 'cancel', handler: () => set('category', previous) },
                {
                  text: 'Ajouter',
                  handler: (use: CategoryUse) => {
                    addCategory({ name, type: use ?? t.type });
                    set('category', name);
                  },
                },
              ],
            }), 350); // après la fermeture de la première fenêtre
            return true;
          },
        },
      ],
      onDidDismiss: (e) => {
        if (e.detail.role === 'backdrop') set('category', previous);
      },
    });

  return (
    <FormModal
      isOpen={isOpen}
      title={transaction ? "Modifier l'opération" : 'Nouvelle opération'}
      onClose={onClose}
      canSave={canSave}
      onSave={() => {
        const note = t.note?.trim();
        const saved = { ...t, label: t.label.trim(), amount: Math.round(t.amount * 100) / 100, note: note || undefined };
        saveTransaction(saved);
        onClose();
        onSaved?.(saved);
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
          <IonSelect
            label="Catégorie"
            value={t.category}
            interface="popover"
            onIonChange={(e) => {
              const v = e.detail.value as string;
              if (v === NEW) newCategory(t.category);
              else set('category', v);
            }}
          >
            {options.map((c) => (
              <IonSelectOption key={c} value={c}>{c}</IonSelectOption>
            ))}
            <IonSelectOption value={NEW}>＋ Nouvelle catégorie…</IonSelectOption>
          </IonSelect>
        </IonItem>
        {t.type === 'recette' && t.category === 'Cotisations' && !t.subscriptionId && (
          <IonItem lines="none">
            <IonNote className="ion-text-wrap" style={{ fontSize: '0.85rem', padding: '6px 0' }}>
              Après l'enregistrement, vous pourrez choisir le membre qui a payé : la cotisation et son reçu seront créés.
            </IonNote>
          </IonItem>
        )}
        <IonItem>
          <IonTextarea
            label="Commentaire"
            labelPlacement="stacked"
            placeholder="Fournisseur, n° de facture, justificatif, précisions…"
            autoGrow
            rows={2}
            maxlength={1000}
            value={t.note ?? ''}
            onIonInput={(e) => set('note', e.detail.value ?? '')}
          />
        </IonItem>
      </IonList>
    </FormModal>
  );
};

export default TransactionForm;
