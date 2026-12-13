import { useEffect, useState } from 'react';
import {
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
} from '@ionic/react';
import FormModal from './FormModal';
import { DON_FORMS, DON_METHODS, DON_NATURES, Donation, DonForm, DonMethod, DonNature, DonorKind } from '../data/types';
import { euros, today, uid } from '../data/utils';
import { useStore } from '../data/store';
import { reductionRate } from './FiscalReceipt';
import { compareMembers, isCompany as isCompanyMember, memberContactEmail, memberDisplayName } from '../data/member';

type Draft = Omit<Donation, 'receiptNumber'> & { receiptNumber?: string };

const blank = (): Draft => ({
  id: uid(),
  date: today(),
  amount: 0,
  donorKind: 'particulier',
  memberId: undefined,
  donorName: '',
  donorFirstName: '',
  donorAddress: '',
  donorPostalCode: '',
  donorCity: '',
  donorEmail: '',
  form: 'Déclaration de don manuel',
  nature: 'Numéraire',
  method: 'Virement, prélèvement, carte bancaire',
  description: '',
});

interface Props {
  isOpen: boolean;
  donation?: Donation;
  presetMemberId?: string;
  onClose: () => void;
  onSaved?: (d: Donation) => void;
}

const DonationForm: React.FC<Props> = ({ isOpen, donation, presetMemberId, onClose, onSaved }) => {
  const { members, saveDonation } = useStore();
  const [d, setD] = useState<Draft>(blank);

  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setD((p) => ({ ...p, [k]: v }));

  /** Reprend les coordonnées d'un membre ; « … 69003 Lyon » est découpé en code postal et commune. */
  const fromMember = (id: string | undefined, base: Draft): Draft => {
    const m = members.find((x) => x.id === id);
    if (!m) return { ...base, memberId: undefined };
    const match = m.address.match(/^(.*?)[,\s]+(\d{5})\s+(.+)$/);
    return {
      ...base,
      memberId: m.id,
      donorKind: isCompanyMember(m) ? 'entreprise' : 'particulier',
      donorName: isCompanyMember(m) ? memberDisplayName(m) : m.lastName,
      donorFirstName: isCompanyMember(m) ? '' : m.firstName,
      donorEmail: memberContactEmail(m),
      donorAddress: match ? match[1] : m.address,
      donorPostalCode: match ? match[2] : base.donorPostalCode,
      donorCity: match ? match[3] : base.donorCity,
    };
  };

  useEffect(() => {
    if (!isOpen) return;
    if (donation) setD({ ...donation });
    else setD(presetMemberId ? fromMember(presetMemberId, blank()) : blank());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, donation, presetMemberId]);

  const isCompany = d.donorKind === 'entreprise';
  const cash = d.nature === 'Numéraire';
  const canSave =
    d.amount > 0 &&
    !!d.date &&
    d.donorName.trim() !== '' &&
    (isCompany || d.donorFirstName.trim() !== '') &&
    d.donorAddress.trim() !== '' &&
    /^\d{5}$/.test(d.donorPostalCode.trim()) &&
    d.donorCity.trim() !== '' &&
    (cash || d.description.trim() !== '');

  return (
    <FormModal
      isOpen={isOpen}
      title={donation ? 'Modifier le don' : 'Nouveau don'}
      onClose={onClose}
      canSave={canSave}
      onSave={() => {
        const saved = saveDonation({
          ...d,
          donorName: d.donorName.trim(),
          donorFirstName: isCompany ? '' : d.donorFirstName.trim(),
          donorPostalCode: d.donorPostalCode.trim(),
          amount: Math.round(d.amount * 100) / 100,
        });
        onClose();
        onSaved?.(saved);
      }}
    >
      <IonSegment value={d.donorKind} onIonChange={(e) => set('donorKind', e.detail.value as DonorKind)}>
        <IonSegmentButton value="particulier"><IonLabel>Particulier</IonLabel></IonSegmentButton>
        <IonSegmentButton value="entreprise"><IonLabel>Entreprise</IonLabel></IonSegmentButton>
      </IonSegment>

      <IonList inset>
        <IonListHeader><IonLabel>Donateur</IonLabel></IonListHeader>
        {!isCompany && (
          <IonItem>
            <IonSelect
              label="Membre de l'association"
              placeholder="Non (donateur extérieur)"
              value={d.memberId ?? ''}
              onIonChange={(e) => setD((p) => fromMember(e.detail.value || undefined, p))}
            >
              <IonSelectOption value="">Non (donateur extérieur)</IonSelectOption>
              {[...members]
                .sort(compareMembers)
                .map((m) => (
                  <IonSelectOption key={m.id} value={m.id}>{isCompanyMember(m) ? memberDisplayName(m) : `${m.lastName} ${m.firstName}`}</IonSelectOption>
                ))}
            </IonSelect>
          </IonItem>
        )}
        <IonItem>
          <IonInput label={isCompany ? 'Dénomination *' : 'Nom *'} labelPlacement="stacked" value={d.donorName} onIonInput={(e) => set('donorName', e.detail.value ?? '')} />
        </IonItem>
        {!isCompany && (
          <IonItem>
            <IonInput label="Prénoms *" labelPlacement="stacked" value={d.donorFirstName} onIonInput={(e) => set('donorFirstName', e.detail.value ?? '')} />
          </IonItem>
        )}
        <IonItem>
          <IonInput label="Adresse *" labelPlacement="stacked" value={d.donorAddress} onIonInput={(e) => set('donorAddress', e.detail.value ?? '')} />
        </IonItem>
        <IonItem>
          <IonInput label="Code postal *" labelPlacement="stacked" inputmode="numeric" maxlength={5} value={d.donorPostalCode} onIonInput={(e) => set('donorPostalCode', e.detail.value ?? '')} />
        </IonItem>
        <IonItem>
          <IonInput label="Commune *" labelPlacement="stacked" value={d.donorCity} onIonInput={(e) => set('donorCity', e.detail.value ?? '')} />
        </IonItem>
        <IonItem>
          <IonInput label="E-mail (pour envoyer le reçu)" labelPlacement="stacked" type="email" value={d.donorEmail} onIonInput={(e) => set('donorEmail', e.detail.value ?? '')} />
        </IonItem>
      </IonList>

      <IonList inset>
        <IonListHeader><IonLabel>Don</IonLabel></IonListHeader>
        <IonItem>
          <IonInput
            label={cash ? 'Montant (€) *' : 'Valeur estimée (€) *'}
            labelPlacement="stacked"
            type="number"
            inputmode="decimal"
            min="0"
            step="0.01"
            value={d.amount || ''}
            onIonInput={(e) => set('amount', Number(e.detail.value) || 0)}
          />
        </IonItem>
        <IonItem>
          <IonInput label="Date du don *" labelPlacement="stacked" type="date" value={d.date} onIonInput={(e) => set('date', e.detail.value ?? '')} />
        </IonItem>
        <IonItem>
          <IonSelect label="Nature" value={d.nature} onIonChange={(e) => set('nature', e.detail.value as DonNature)}>
            {DON_NATURES.map((n) => <IonSelectOption key={n} value={n}>{n}</IonSelectOption>)}
          </IonSelect>
        </IonItem>
        {cash ? (
          <IonItem>
            <IonSelect label="Mode de versement" value={d.method} onIonChange={(e) => set('method', e.detail.value as DonMethod)}>
              {DON_METHODS.map((m) => <IonSelectOption key={m} value={m}>{m}</IonSelectOption>)}
            </IonSelect>
          </IonItem>
        ) : (
          <IonItem>
            <IonTextarea
              label="Description *"
              labelPlacement="stacked"
              autoGrow
              placeholder={d.nature === 'Abandon de frais' ? 'Ex. : frais kilométriques du 01/03 au 30/06, 1 240 km' : 'Ex. : 12 tables pliantes'}
              value={d.description}
              onIonInput={(e) => set('description', e.detail.value ?? '')}
            />
          </IonItem>
        )}
        <IonItem>
          <IonSelect label="Forme" value={d.form} onIonChange={(e) => set('form', e.detail.value as DonForm)}>
            {DON_FORMS.map((f) => <IonSelectOption key={f} value={f}>{f}</IonSelectOption>)}
          </IonSelect>
        </IonItem>
      </IonList>

      <IonNote className="ion-padding-horizontal" style={{ display: 'block' }}>
        {d.amount > 0 && (
          <>
            Réduction d'impôt indicative : <strong>{euros(d.amount * reductionRate(d))}</strong> (
            {isCompany ? '60 %, dans la limite de 20 000 € ou 0,5 % du chiffre d’affaires' : '66 %, dans la limite de 20 % du revenu imposable'}).{' '}
          </>
        )}
        {cash
          ? 'Une recette « Dons » sera ajoutée à la trésorerie.'
          : 'Aucune écriture de trésorerie : un don en nature ou un abandon de frais ne fait pas entrer d’argent.'}
      </IonNote>
    </FormModal>
  );
};

export default DonationForm;
