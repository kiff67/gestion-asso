import { IonButton, IonIcon, IonItem, IonLabel, IonList, IonListHeader, IonNote, IonSegment, IonSegmentButton, useIonAlert, useIonToast } from '@ionic/react';
import { useState } from 'react';
import { addOutline, createOutline, pricetagOutline, trashOutline } from 'ionicons/icons';
import { useStore } from '../data/store';
import { TransactionType } from '../data/types';
import { categoriesFor, categoryExists, isBaseCategory } from '../data/categories';

/** Réglages → Catégories : ajouter, renommer, supprimer les catégories propres à l'association. */
const CategoryManager: React.FC = () => {
  const store = useStore();
  const { categories = [], transactions, addCategory, renameCategory, removeCategory } = store;
  const [type, setType] = useState<TransactionType>('dépense');
  const [presentAlert] = useIonAlert();
  const [presentToast] = useIonToast();
  const toast = (message: string, color = 'success') => presentToast({ message, duration: 2200, color, position: 'top' });

  const all = categoriesFor(categories, type);
  const uses = (name: string) => transactions.filter((t) => t.category === name).length;
  const custom = (name: string) => categories.some((c) => c.name === name && c.type === type);

  const askName = (header: string, value: string, onOk: (name: string) => void) =>
    presentAlert({
      header,
      inputs: [{ name: 'name', type: 'text', value, placeholder: 'Nom de la catégorie', attributes: { maxlength: 40 } }],
      buttons: [
        { text: 'Annuler', role: 'cancel' },
        {
          text: 'Enregistrer',
          handler: (v: { name: string }) => {
            const name = (v.name ?? '').trim();
            if (!name) return false;
            if (name !== value && categoryExists(store, name, value)) {
              toast(`La catégorie « ${name} » existe déjà.`, 'danger');
              return false;
            }
            onOk(name);
            return true;
          },
        },
      ],
    });

  const add = () =>
    askName(type === 'dépense' ? 'Nouvelle catégorie de dépense' : 'Nouvelle catégorie de recette', '', (name) => {
      addCategory({ name, type });
      toast(`Catégorie « ${name} » ajoutée`);
    });

  const rename = (old: string) =>
    askName('Renommer la catégorie', old, (name) => {
      if (name === old) return;
      renameCategory(old, name);
      const n = uses(old);
      toast(n ? `Renommée (${n} opération${n > 1 ? 's' : ''} mise${n > 1 ? 's' : ''} à jour)` : 'Catégorie renommée');
    });

  const remove = (name: string) => {
    const n = uses(name);
    presentAlert({
      header: `Supprimer « ${name} » ?`,
      message: n
        ? `${n} opération${n > 1 ? 's utilisent' : ' utilise'} cette catégorie : elle${n > 1 ? 's' : ''} sera${n > 1 ? 'ont' : ''} classée${n > 1 ? 's' : ''} dans « Autre ».`
        : "Aucune opération n'utilise cette catégorie.",
      buttons: [
        { text: 'Annuler', role: 'cancel' },
        { text: 'Supprimer', role: 'destructive', handler: () => removeCategory(name, 'Autre') },
      ],
    });
  };

  return (
    <>
      <IonList inset>
        <IonListHeader>
          <IonLabel>Catégories des opérations</IonLabel>
          <IonButton size="small" onClick={add}>
            <IonIcon icon={addOutline} slot="start" /> Ajouter
          </IonButton>
        </IonListHeader>
        <IonItem lines="none">
          <IonSegment value={type} onIonChange={(e) => setType(e.detail.value as TransactionType)}>
            <IonSegmentButton value="dépense"><IonLabel>Dépenses</IonLabel></IonSegmentButton>
            <IonSegmentButton value="recette"><IonLabel>Recettes</IonLabel></IonSegmentButton>
          </IonSegment>
        </IonItem>
        {all.map((c) => {
          const n = uses(c);
          const mine = custom(c);
          return (
            <IonItem key={c} className="category-item">
              <IonIcon icon={pricetagOutline} slot="start" color={mine ? 'primary' : 'medium'} />
              <IonLabel>
                {c}
                <p>
                  {mine ? 'Ajoutée' : isBaseCategory(c) ? 'De base' : 'Utilisée'}
                  {n > 0 && ` · ${n} opération${n > 1 ? 's' : ''}`}
                </p>
              </IonLabel>
              {mine && (
                <>
                  <IonButton slot="end" fill="clear" aria-label={`Renommer ${c}`} onClick={() => rename(c)}>
                    <IonIcon slot="icon-only" icon={createOutline} />
                  </IonButton>
                  <IonButton slot="end" fill="clear" color="danger" aria-label={`Supprimer ${c}`} onClick={() => remove(c)}>
                    <IonIcon slot="icon-only" icon={trashOutline} />
                  </IonButton>
                </>
              )}
            </IonItem>
          );
        })}
      </IonList>
      <IonNote className="ion-padding-horizontal" style={{ display: 'block' }}>
        Les catégories de base ne peuvent pas être modifiées. Une catégorie peut aussi être créée directement depuis le
        formulaire d'une opération (« ＋ Nouvelle catégorie… »). Renommer une catégorie met à jour les opérations déjà classées.
      </IonNote>
    </>
  );
};

export default CategoryManager;
