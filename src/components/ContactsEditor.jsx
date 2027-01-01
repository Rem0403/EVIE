import EditCards from './EditCards.jsx';
import PhoneInput from './PhoneInput.jsx';
import PickMenu from './PickMenu.jsx';
import { CONTACT_ROLES, contactKind, contactLabel, DOCTOR_TYPES } from '../lib/careplan.js';

export const blankContact = () => ({ name: '', role: 'family', phone: '' });

const summary = (c) => ({ title: c.name, sub: [contactLabel(c), c.phone || 'No phone number yet'].filter(Boolean).join(' · ') });

// Rows of name, role and phone. Used by the care plan and by setup; cleanContacts() checks them.
export default function ContactsEditor({ contacts, onChange, addLabel = '+ Add contact' }) {
  return (
    <EditCards items={contacts} onChange={onChange} blank={blankContact} noun="Contact" addLabel={addLabel} summary={summary}>
      {(c, change) => {
        const { role, doctorType = '' } = contactKind(c);
        const setKind = (kind) => change({ role: 'doctor', doctorType: kind || '' });
        const typed = doctorType && !DOCTOR_TYPES.some(([key]) => key === doctorType);
        return (
        <div className="stack log-lined">
          <label>
            <span className="req">Name</span>
            <input aria-required="true" value={c.name} onChange={(e) => change({ name: e.target.value })} maxLength={80} placeholder="e.g. Dr. Patel" />
          </label>
          <PickMenu title="Who they are" options={CONTACT_ROLES} value={role} required onChange={(next) => change({ role: next, doctorType: '' })} />
          {role === 'doctor' && (
            <PickMenu title="Kind of doctor" options={DOCTOR_TYPES} value={doctorType || null} onChange={setKind}
              own={typed ? [doctorType] : []} onAdd={setKind} onForget={() => setKind('')} />
          )}
          <label>
            <span className="req">Phone</span>
            <PhoneInput aria-required="true" value={c.phone} onChange={(phone) => change({ phone })} />
          </label>
        </div>
        );
      }}
    </EditCards>
  );
}
