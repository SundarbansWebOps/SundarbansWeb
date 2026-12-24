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
