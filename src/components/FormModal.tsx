import {
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonModal,
  IonTitle,
  IonToolbar,
} from '@ionic/react';

interface Props {
  isOpen: boolean;
  title: string;
  onClose: () => void;
  onSave: () => void;
  canSave: boolean;
  children: React.ReactNode;
}

/** Modale générique avec boutons Annuler / Enregistrer. */
const FormModal: React.FC<Props> = ({ isOpen, title, onClose, onSave, canSave, children }) => (
  <IonModal isOpen={isOpen} onDidDismiss={onClose}>
    <IonHeader>
      <IonToolbar>
        <IonButtons slot="start">
          <IonButton onClick={onClose}>Annuler</IonButton>
        </IonButtons>
        <IonTitle>{title}</IonTitle>
        <IonButtons slot="end">
          <IonButton strong disabled={!canSave} onClick={onSave}>
            Enregistrer
          </IonButton>
        </IonButtons>
      </IonToolbar>
    </IonHeader>
    <IonContent className="ion-padding">{children}</IonContent>
  </IonModal>
);

export default FormModal;
