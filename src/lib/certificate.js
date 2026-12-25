// What a certificate says, separate from how it is drawn (components/certificates).

// The printed link must outlive whichever host drew the certificate, so it is never location.host.
export const CERTIFICATE_ORIGIN = 'https://sundarbans.iitmbs.org';

export const verifyUrl = (id) =>
  `${CERTIFICATE_ORIGIN}/#/verify-certificate?id=${encodeURIComponent(id)}`;

/** Winner placements. `custom` prints the organizer's own title, such as "Best Speaker". */
export const PLACEMENTS = {
  first: { title: 'First Place', mark: '1', suffix: 'st' },
  second: { title: 'Second Place', mark: '2', suffix: 'nd' },
  third: { title: 'Third Place', mark: '3', suffix: 'rd' },
  custom: { title: '', mark: '', suffix: '' },
};

export const awardTitle = ({ placement, customTitle }) =>
  placement === 'custom' ? customTitle?.trim() || 'Special Award' : PLACEMENTS[placement].title;

const day = (iso) => {
  const [y, m, d] = iso.split('-').map(Number);
  const month = new Date(Date.UTC(y, m - 1, d)).toLocaleString('en-GB', {
    month: 'long',
    timeZone: 'UTC',
  });
  return { d, month, y };
};

/** "12 December 2026", "12–14 December 2026" or "30 November – 2 December 2026". */
export function eventDates({ event_date: from, event_end_date: to }) {
  const a = day(from);
  if (!to) return `${a.d} ${a.month} ${a.y}`;
  const b = day(to);
  const end = `${b.d} ${b.month} ${b.y}`;
  if (a.y !== b.y) return `${a.d} ${a.month} ${a.y} – ${end}`;
  return a.month === b.month ? `${a.d}–${end}` : `${a.d} ${a.month} – ${end}`;
}

/** The day a certificate was issued, in India whatever the reader's clock says. */
export const issuedOn = (at) =>
  new Date(at).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'Asia/Kolkata',
  });

/** "Riya Sen - First Place - Open Mic Night.pdf", without characters a file name cannot hold. */
export const pdfName = (a) =>
  `${[a.name, awardName(a), a.event_name].join(' - ').replace(/[\\/:*?"<>|]+/g, ' ')}.pdf`;

/** What an award row was given for: "First Place", "Best Speaker" or "Participation". */
export const awardName = (a) =>
  a.placement
    ? awardTitle({ placement: a.placement, customTitle: a.custom_title })
    : 'Participation';

/** A certificate row from the database, as CertificateSheet's props. */
export const sheetProps = (a) => ({
  communityId: a.community_code,
  kind: a.placement ? 'winner' : 'participation',
  placement: a.placement ?? 'first',
  customTitle: a.custom_title ?? '',
  recipient: a.name,
  team: a.team ?? '',
  event: a.event_name,
  date: eventDates(a),
  issued: issuedOn(a.issued_at),
  id: a.code,
  signers: (a.signers ?? []).map((s) => ({
    ...s,
    signature: `data:image/svg+xml,${encodeURIComponent(s.signature)}`,
  })),
});

const PLACES = [
  [/^(1|1st|first)( place)?$/i, 'first'],
  [/^(2|2nd|second)( place)?$/i, 'second'],
  [/^(3|3rd|third)( place)?$/i, 'third'],
];
const TITLE_MAX = 40;
const TEAM_MAX = 60;

/**
 * Reads a list pasted from a sheet: one student per line, tabs or commas between cells. The words
 * before the email are the name to print (serial and roll numbers are skipped); after it come the
 * award and the team, both optional. A blank award means Participation, and anything that is not a
 * place is a custom title.
 */
export function parseAwardList(text) {
  const rows = [];
  const errors = [];
  let started = false;
  text.split(/\r?\n/).forEach((line, i) => {
    if (!line.trim()) return;
    const cells = line
      .split(line.includes('\t') ? '\t' : /[,;]/)
      .map((c) => c.trim().replace(/^"(.*)"$/, '$1'));
    const at = cells.findIndex((c) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(c));
    const heading = !started && at < 0 && !line.includes('@');
    started = true;
    if (heading) return;
    if (at < 0) return void errors.push(`Line ${i + 1} has no valid email.`);
    const [award = '', team = ''] = cells.slice(at + 1);
    const row = { email: cells[at].toLowerCase() };
    const name = cells
      .slice(0, at)
      .filter((c) => /\p{L}/u.test(c) && !/\d/.test(c))
      .join(' ')
      .replace(/\s+/g, ' ');
    if (name) row.name = name;
    if (award && !/^(participa\w*|[-–])$/i.test(award)) {
      row.placement = PLACES.find(([words]) => words.test(award))?.[1] ?? 'custom';
      if (row.placement === 'custom') row.custom_title = award;
    }
    if (team) row.team = team;
    if (row.custom_title?.length > TITLE_MAX)
      errors.push(`Line ${i + 1}: the award is longer than ${TITLE_MAX} characters.`);
    if (team.length > TEAM_MAX)
      errors.push(`Line ${i + 1}: the team is longer than ${TEAM_MAX} characters.`);
    rows.push(row);
  });
  return { rows, errors };
}
