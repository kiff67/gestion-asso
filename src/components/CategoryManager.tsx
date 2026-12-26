import {
  IonButton,
  IonIcon,
  IonItem,
  IonLabel,
  IonList,
  IonListHeader,
  IonNote,
  IonSegment,
  IonSegmentButton,
  IonSelect,
  IonSelectOption,
  useIonAlert,
  useIonToast,
} from '@ionic/react';
import { useState } from 'react';
import { addOutline, createOutline, pricetagOutline, trashOutline } from 'ionicons/icons';
import { useStore } from '../data/store';
import { CATEGORY_USE_LABEL, CategoryUse, TransactionType } from '../data/types';
import { categoriesFor, categoryExists, categoryUse, isSystemCategory, usableFor } from '../data/categories';

type View = 'toutes' | TransactionType;
const USES: CategoryUse[] = ['dépense', 'recette', 'les deux'];

/** Réglages → Catégories : ajouter, renommer, supprimer les catégories, et choisir si elles servent aux dépenses, aux recettes ou aux deux. */
const CategoryManager: React.FC = () => {
  const store = useStore();
  const { categories = [], transactions, addCategory, renameCategory, removeCategory, setCategoryUse } = store;
  const [view, setView] = useState<View>('toutes');
  const [presentAlert] = useIonAlert();
  const [presentToast] = useIonToast();
  const toast = (message: string, color = 'success') => presentToast({ message, duration: 2200, color, position: 'top' });

  const customOf = (name: string) => categories.find((c) => c.name === name);
  const useOf = (name: string): CategoryUse => categoryUse(categories, name);
  const all = categoriesFor(categories, view === 'toutes' ? undefined : view);
  const uses = (name: string, type?: TransactionType) =>
    transactions.filter((t) => t.category === name && (!type || t.type === type)).length;

  const askName = (header: string, value: string, onOk: (name: string) => void) =>
    presentAlert({
      header,
      inputs: [{ name: 'name', type: 'text', value, placeholder: 'Nom de la catégorie', attributes: { maxlength: 40 } }],
      buttons: [
        { text: 'Annuler', role: 'cancel' },
        {
          text: 'Suivant',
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

  const askUse = (name: string, current: CategoryUse, onOk: (use: CategoryUse) => void) =>
    presentAlert({
      header: `« ${name} » sert pour…`,
      inputs: USES.map((u) => ({ type: 'radio' as const, label: CATEGORY_USE_LABEL[u], value: u, checked: u === current })),
      buttons: [
        { text: 'Annuler', role: 'cancel' },
        { text: 'Enregistrer', handler: (u: CategoryUse) => onOk(u) },
      ],
    });

  const add = () =>
    askName('Nouvelle catégorie', '', (name) => {
      // l'usage proposé par défaut suit l'onglet affiché
      // on attend la fermeture de la première fenêtre avant d'ouvrir la seconde
      window.setTimeout(
        () =>
          askUse(name, view === 'toutes' ? 'les deux' : view, (use) => {
            addCategory({ name, type: use });
            toast(`Catégorie « ${name} » ajoutée (${CATEGORY_USE_LABEL[use].toLowerCase()})`);
          }),
        350,
      );
    });

  const changeUse = (name: string, use: CategoryUse) => {
    const c = customOf(name);
    if (!c || c.type === use) return;
    // opérations déjà classées dans un type qui ne propose plus la catégorie : on prévient, sans rien modifier
    const orphan = (['dépense', 'recette'] as const).filter((t) => !usableFor(use, t)).reduce((n, t) => n + uses(name, t), 0);
    setCategoryUse(name, use);
    toast(
      orphan
        ? `« ${name} » : ${CATEGORY_USE_LABEL[use].toLowerCase()}. ${orphan} opération${orphan > 1 ? 's gardent' : ' garde'} cette catégorie.`
        : `« ${name} » : ${CATEGORY_USE_LABEL[use].toLowerCase()}`,
    );
  };

  const rename = (old: string) =>
    presentAlert({
      header: 'Renommer la catégorie',
      inputs: [{ name: 'name', type: 'text', value: old, attributes: { maxlength: 40 } }],
      buttons: [
        { text: 'Annuler', role: 'cancel' },
        {
          text: 'Enregistrer',
          handler: (v: { name: string }) => {
            const name = (v.name ?? '').trim();
            if (!name) return false;
            if (name === old) return true;
            if (categoryExists(store, name, old)) {
              toast(`La catégorie « ${name} » existe déjà.`, 'danger');
              return false;
            }
            const n = uses(old);
            renameCategory(old, name);
            toast(n ? `Renommée (${n} opération${n > 1 ? 's' : ''} mise${n > 1 ? 's' : ''} à jour)` : 'Catégorie renommée');
            return true;
          },
        },
      ],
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
          <IonSegment value={view} onIonChange={(e) => setView(e.detail.value as View)}>
            <IonSegmentButton value="toutes"><IonLabel>Toutes</IonLabel></IonSegmentButton>
            <IonSegmentButton value="dépense"><IonLabel>Dépenses</IonLabel></IonSegmentButton>
            <IonSegmentButton value="recette"><IonLabel>Recettes</IonLabel></IonSegmentButton>
          </IonSegment>
        </IonItem>
        {all.map((c) => {
          const n = uses(c);
          const mine = !!customOf(c);
          const use = useOf(c);
          return (
            <IonItem key={c} className="category-item">
              <IonIcon icon={pricetagOutline} slot="start" color={mine ? 'primary' : 'medium'} />
              <IonLabel>
                {c}
                <p>
                  {mine
                    ? 'Modifiable'
                    : c === 'Autre'
                      ? 'Réservée : reçoit les opérations des catégories supprimées'
                      : isSystemCategory(c)
                        ? 'Réservée : utilisée par les reçus'
                        : 'Ancienne catégorie'}
                  {n > 0 && ` · ${n} opération${n > 1 ? 's' : ''}`}
                </p>
              </IonLabel>
              {mine ? (
                <>
                  <IonSelect
                    slot="end"
                    className="category-use"
                    aria-label={`Usage de ${c}`}
                    interface="popover"
                    value={use}
                    onIonChange={(e) => changeUse(c, e.detail.value)}
                  >
                    {USES.map((u) => <IonSelectOption key={u} value={u}>{CATEGORY_USE_LABEL[u]}</IonSelectOption>)}
                  </IonSelect>
                  <IonButton slot="end" fill="clear" aria-label={`Renommer ${c}`} onClick={() => rename(c)}>
                    <IonIcon slot="icon-only" icon={createOutline} />
                  </IonButton>
                  <IonButton slot="end" fill="clear" color="danger" aria-label={`Supprimer ${c}`} onClick={() => remove(c)}>
                    <IonIcon slot="icon-only" icon={trashOutline} />
                  </IonButton>
                </>
              ) : (
                <span slot="end" className={`use-tag use-${use === 'les deux' ? 'both' : use === 'dépense' ? 'out' : 'in'}`}>
                  {CATEGORY_USE_LABEL[use]}
                </span>
              )}
            </IonItem>
          );
        })}
      </IonList>
      <IonNote className="ion-padding-horizontal" style={{ display: 'block' }}>
        Toutes les catégories se renomment, se suppriment et peuvent servir aux dépenses, aux recettes ou aux deux, sauf
        « Cotisations » et « Dons » (posées par les reçus) et « Autre ». Renommer une catégorie met à jour les opérations
        déjà classées ; en supprimer une les classe dans « Autre ». Une catégorie peut aussi être créée depuis le formulaire
        d'une opération (« ＋ Nouvelle catégorie… »).
      </IonNote>
    </>
  );
};

export default CategoryManager;
