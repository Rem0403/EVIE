import EditCards from './EditCards.jsx';
import PickMenu from './PickMenu.jsx';
import { CONTACT_ROLES, contactKind, contactLabel, DOCTOR_TYPES } from '../lib/careplan.js';

export const blankContact = () => ({ name: '', role: 'family', phone: '' });

const summary = (c) => ({ title: c.name, sub: [contactLabel(c), c.phone || 'No phone number yet'].filter(Boolean).join(' · ') });

// Rows of name, role and phone. Used by the care plan and by setup; cleanContacts() checks them.
export default function ContactsEditor({ contacts, onChange, addLabel = '+ Add contact' }) {
  return (
    <EditCards items={contacts} onChange={onChange} blank={blankContact} noun="Contact" addLabel={addLabel} summary={summary}>
      {(c, change) => (
        <div className="stack log-lined">
          <label>
            Name
            <input value={c.name} onChange={(e) => change({ name: e.target.value })} maxLength={80} placeholder="e.g. Dr. Patel" />
          </label>
          <PickMenu title="Who they are" options={CONTACT_ROLES} value={contactKind(c).role} required onChange={(role) => change({ role, doctorType: '' })} />
          {contactKind(c).role === 'doctor' && (
            <PickMenu title="Kind of doctor" options={DOCTOR_TYPES} value={contactKind(c).doctorType || null}
              onChange={(kind) => change({ role: 'doctor', doctorType: kind || '' })} />
          )}
          <label>
            Phone
            <input type="tel" value={c.phone} onChange={(e) => change({ phone: e.target.value })} maxLength={40} />
          </label>
        </div>
      )}
    </EditCards>
  );
}
