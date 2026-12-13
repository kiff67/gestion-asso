import { useEffect, useState } from 'react';
import { IonInput, IonItem, IonList, IonSelect, IonSelectOption, IonTextarea, IonToggle } from '@ionic/react';
import FormModal from './FormModal';
import { Member, ROLES, Role } from '../data/types';
import { euros, today, uid } from '../data/utils';
import { useStore } from '../data/store';

const blank = (): Member => ({
  id: uid(),
  firstName: '',
  lastName: '',
  email: '',
  phone: '',
  address: '',
  role: 'Membre',
  joinDate: today(),
  notes: '',
  active: true,
});

interface Props {
  isOpen: boolean;
  member?: Member;
  onClose: () => void;
}

const MemberForm: React.FC<Props> = ({ isOpen, member, onClose }) => {
  const { saveMember, settings } = useStore();
  const [m, setM] = useState<Member>(blank);

  useEffect(() => {
    if (isOpen) setM(member ? { ...member } : blank());
  }, [isOpen, member]);

  const set = <K extends keyof Member>(k: K, v: Member[K]) => setM((p) => ({ ...p, [k]: v }));
  const emailOk = !m.email || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(m.email);
  const canSave = m.firstName.trim() !== '' && m.lastName.trim() !== '' && emailOk;

  return (
    <FormModal
      isOpen={isOpen}
      title={member ? 'Modifier le membre' : 'Nouveau membre'}
      onClose={onClose}
      canSave={canSave}
      onSave={() => {
        saveMember({ ...m, firstName: m.firstName.trim(), lastName: m.lastName.trim() });
        onClose();
      }}
    >
      <IonList inset>
        <IonItem>
          <IonInput label="Prénom *" labelPlacement="stacked" value={m.firstName} onIonInput={(e) => set('firstName', e.detail.value ?? '')} />
        </IonItem>
        <IonItem>
          <IonInput label="Nom *" labelPlacement="stacked" value={m.lastName} onIonInput={(e) => set('lastName', e.detail.value ?? '')} />
        </IonItem>
        <IonItem>
          <IonInput
            label="E-mail"
            labelPlacement="stacked"
            type="email"
            value={m.email}
            className={emailOk ? '' : 'ion-invalid ion-touched'}
            errorText="Adresse e-mail invalide"
            onIonInput={(e) => set('email', e.detail.value ?? '')}
          />
        </IonItem>
        <IonItem>
          <IonInput label="Téléphone" labelPlacement="stacked" type="tel" value={m.phone} onIonInput={(e) => set('phone', e.detail.value ?? '')} />
        </IonItem>
        <IonItem>
          <IonInput label="Adresse" labelPlacement="stacked" value={m.address} onIonInput={(e) => set('address', e.detail.value ?? '')} />
        </IonItem>
      </IonList>
      <IonList inset>
        <IonItem>
          <IonSelect label="Rôle" value={m.role} onIonChange={(e) => set('role', e.detail.value as Role)}>
            {ROLES.map((r) => (
              <IonSelectOption key={r} value={r}>{r}</IonSelectOption>
            ))}
          </IonSelect>
        </IonItem>
        <IonItem>
          <IonSelect label="Tarif de cotisation" interface="action-sheet" value={m.feeRateId ?? settings.feeRates[0]?.id} onIonChange={(e) => set('feeRateId', e.detail.value)}>
            {settings.feeRates.map((r) => (
              <IonSelectOption key={r.id} value={r.id}>{r.label} – {euros(r.amount)}</IonSelectOption>
            ))}
          </IonSelect>
        </IonItem>
        <IonItem>
          <IonInput label="Date d'adhésion" labelPlacement="stacked" type="date" value={m.joinDate} onIonInput={(e) => set('joinDate', e.detail.value ?? '')} />
        </IonItem>
        <IonItem>
          <IonToggle checked={m.active} onIonChange={(e) => set('active', e.detail.checked)}>Membre actif</IonToggle>
        </IonItem>
        <IonItem>
          <IonTextarea label="Notes" labelPlacement="stacked" autoGrow value={m.notes} onIonInput={(e) => set('notes', e.detail.value ?? '')} />
        </IonItem>
      </IonList>
    </FormModal>
  );
};

export default MemberForm;
