import EditCards from './EditCards.jsx';
import { CONTACT_ROLES } from '../lib/careplan.js';
import { labelOf } from '../lib/format.js';

export const blankContact = () => ({ name: '', role: 'family', phone: '' });

const summary = (c) => ({ title: c.name, sub: [labelOf(CONTACT_ROLES, c.role), c.phone || 'No phone number yet'].filter(Boolean).join(' · ') });

// Rows of name, role and phone. Used by the care plan and by setup; cleanContacts() checks them.
export default function ContactsEditor({ contacts, onChange, addLabel = '+ Add contact' }) {
  return (
    <EditCards items={contacts} onChange={onChange} blank={blankContact} noun="Contact" addLabel={addLabel} summary={summary}>
      {(c, change) => (
        <>
          <label>
            Name
            <input value={c.name} onChange={(e) => change({ name: e.target.value })} maxLength={80} placeholder="e.g. Dr. Patel" />
          </label>
          {/* A menu, not chips: eight roles took three rows on every contact. */}
          <div className="contact-fields">
            <label>
              Who they are
              <select value={c.role} onChange={(e) => change({ role: e.target.value })}>
                {CONTACT_ROLES.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
              </select>
            </label>
            <label>
              Phone
              <input type="tel" value={c.phone} onChange={(e) => change({ phone: e.target.value })} maxLength={40} />
            </label>
          </div>
        </>
      )}
    </EditCards>
  );
}
