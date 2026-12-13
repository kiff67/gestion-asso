import { useEffect, useState } from 'react';
import {
  IonButton,
  IonIcon,
  IonInput,
  IonItem,
  IonLabel,
  IonList,
  IonListHeader,
  IonNote,
  IonSegment,
  IonSegmentButton,
  IonSelect,
  IonSelectOption,
  IonTextarea,
  IonToggle,
} from '@ionic/react';
import { addOutline, trashOutline } from 'ionicons/icons';
import FormModal from './FormModal';
import { Member, MemberKind, Representative, ROLES, Role } from '../data/types';
import { euros, today, uid } from '../data/utils';
import { useStore } from '../data/store';

const blankRep = (): Representative => ({ id: uid(), firstName: '', lastName: '', position: '', email: '', phone: '' });

const blank = (): Member => ({
  id: uid(),
  kind: 'particulier',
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

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const emailValid = (e: string) => !e || EMAIL_RE.test(e);
/** SIRET : 14 chiffres (SIREN : 9 chiffres), espaces acceptés. */
const siretValid = (s: string) => !s || /^(\d{9}|\d{14})$/.test(s.replace(/\s/g, ''));

interface Props {
  isOpen: boolean;
  member?: Member;
  onClose: () => void;
}

const MemberForm: React.FC<Props> = ({ isOpen, member, onClose }) => {
  const { saveMember, settings } = useStore();
  const [m, setM] = useState<Member>(blank);

  useEffect(() => {
    if (!isOpen) return;
    const base = member ? { ...member, kind: member.kind ?? 'particulier' } : blank();
    // une entreprise a toujours au moins une ligne de représentant à remplir
    if (base.kind === 'entreprise' && !base.representatives?.length) base.representatives = [blankRep()];
    setM(base);
  }, [isOpen, member]);

  const set = <K extends keyof Member>(k: K, v: Member[K]) => setM((p) => ({ ...p, [k]: v }));
  const company = m.kind === 'entreprise';
  const reps = m.representatives ?? [];

  const setKind = (kind: MemberKind) =>
    setM((p) => ({
      ...p,
      kind,
      representatives: kind === 'entreprise' && !p.representatives?.length ? [blankRep()] : p.representatives,
    }));
  const setRep = (id: string, patch: Partial<Representative>) =>
    setM((p) => ({ ...p, representatives: (p.representatives ?? []).map((r) => (r.id === id ? { ...r, ...patch } : r)) }));
  const addRep = () => setM((p) => ({ ...p, representatives: [...(p.representatives ?? []), blankRep()] }));
  const removeRep = (id: string) =>
    setM((p) => ({ ...p, representatives: (p.representatives ?? []).filter((r) => r.id !== id) }));

  const emailOk = emailValid(m.email);
  const repsOk =
    reps.length > 0 &&
    reps.every((r) => r.firstName.trim() !== '' && r.lastName.trim() !== '' && emailValid(r.email));
  const canSave = company
    ? (m.companyName ?? '').trim() !== '' && siretValid(m.siret ?? '') && emailOk && repsOk
    : m.firstName.trim() !== '' && m.lastName.trim() !== '' && emailOk;

  const save = () => {
    const trimmed: Member = company
      ? {
          ...m,
          firstName: '',
          lastName: '',
          companyName: (m.companyName ?? '').trim(),
          siret: (m.siret ?? '').replace(/\s/g, ''),
          website: (m.website ?? '').trim(),
          representatives: reps.map((r) => ({
            ...r,
            firstName: r.firstName.trim(),
            lastName: r.lastName.trim(),
            position: r.position.trim(),
            email: r.email.trim(),
            phone: r.phone.trim(),
          })),
        }
      : {
          ...m,
          firstName: m.firstName.trim(),
          lastName: m.lastName.trim(),
          companyName: undefined,
          siret: undefined,
          website: undefined,
          representatives: undefined,
        };
    saveMember(trimmed);
    onClose();
  };

  return (
    <FormModal
      isOpen={isOpen}
      title={member ? 'Modifier le membre' : 'Nouveau membre'}
      onClose={onClose}
      canSave={canSave}
      onSave={save}
    >
      <IonSegment value={m.kind} onIonChange={(e) => setKind(e.detail.value as MemberKind)} className="kind-segment">
        <IonSegmentButton value="particulier"><IonLabel>Particulier</IonLabel></IonSegmentButton>
        <IonSegmentButton value="entreprise"><IonLabel>Entreprise</IonLabel></IonSegmentButton>
      </IonSegment>

      {company ? (
        <IonList inset>
          <IonItem>
            <IonInput label="Raison sociale *" labelPlacement="stacked" placeholder="ex. Boulangerie du Parc SARL" value={m.companyName} onIonInput={(e) => set('companyName', e.detail.value ?? '')} />
          </IonItem>
          <IonItem>
            <IonInput
              label="SIRET"
              labelPlacement="stacked"
              inputmode="numeric"
              placeholder="14 chiffres"
              value={m.siret}
              className={siretValid(m.siret ?? '') ? '' : 'ion-invalid ion-touched'}
              errorText="9 chiffres (SIREN) ou 14 chiffres (SIRET)"
              onIonInput={(e) => set('siret', e.detail.value ?? '')}
            />
          </IonItem>
          <IonItem>
            <IonInput
              label="E-mail de l'entreprise"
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
          <IonItem>
            <IonInput label="Site internet" labelPlacement="stacked" type="url" placeholder="https://…" value={m.website} onIonInput={(e) => set('website', e.detail.value ?? '')} />
          </IonItem>
        </IonList>
      ) : (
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
      )}

      {company && (
        <>
          <IonListHeader>
            <IonLabel>Représentants</IonLabel>
            <IonButton size="small" onClick={addRep}>
              <IonIcon icon={addOutline} slot="start" /> Ajouter
            </IonButton>
          </IonListHeader>
          {reps.map((r, i) => (
            <IonList inset key={r.id} className="rep-card">
              <IonItem lines="full">
                <IonLabel>
                  <strong>{i === 0 ? 'Représentant principal' : `Représentant ${i + 1}`}</strong>
                </IonLabel>
                <IonButton
                  slot="end"
                  fill="clear"
                  color="danger"
                  disabled={reps.length === 1}
                  aria-label="Retirer ce représentant"
                  onClick={() => removeRep(r.id)}
                >
                  <IonIcon slot="icon-only" icon={trashOutline} />
                </IonButton>
              </IonItem>
              <IonItem>
                <IonInput label="Prénom *" labelPlacement="stacked" value={r.firstName} onIonInput={(e) => setRep(r.id, { firstName: e.detail.value ?? '' })} />
              </IonItem>
              <IonItem>
                <IonInput label="Nom *" labelPlacement="stacked" value={r.lastName} onIonInput={(e) => setRep(r.id, { lastName: e.detail.value ?? '' })} />
              </IonItem>
              <IonItem>
                <IonInput label="Fonction" labelPlacement="stacked" placeholder="ex. Gérant(e), Directeur(rice)…" value={r.position} onIonInput={(e) => setRep(r.id, { position: e.detail.value ?? '' })} />
              </IonItem>
              <IonItem>
                <IonInput
                  label="E-mail"
                  labelPlacement="stacked"
                  type="email"
                  value={r.email}
                  className={emailValid(r.email) ? '' : 'ion-invalid ion-touched'}
                  errorText="Adresse e-mail invalide"
                  onIonInput={(e) => setRep(r.id, { email: e.detail.value ?? '' })}
                />
              </IonItem>
              <IonItem lines="none">
                <IonInput label="Téléphone" labelPlacement="stacked" type="tel" value={r.phone} onIonInput={(e) => setRep(r.id, { phone: e.detail.value ?? '' })} />
              </IonItem>
            </IonList>
          ))}
          <IonNote className="ion-padding-horizontal" style={{ display: 'block' }}>
            Le représentant principal figure sur les reçus (« représentée par … »). Au moins un représentant est requis.
          </IonNote>
        </>
      )}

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
