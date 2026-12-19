import { afterEach, describe, expect, it, vi } from 'vitest';
import { LICENCE_DECLINED, licenceAsked, registerLicenceAsker, withCommunityLicence } from './communityLicence';
import { forumWriteFailure } from '../utils/forumWriteFailure';

const TEXT = { id: 't2', chiave: 'CONTRIBUTO_COMMUNITY' as const, versione: 2, titolo: 'Scrivere nella Community', corpo: 'CC BY 4.0', conferma: 'Ho letto e accetto', azione: 'Pubblica' };
const asked = { status: 409, message: 'Prima di pubblicare…', data: { richiedeTesto: TEXT } };

afterEach(() => registerLicenceAsker(null));

describe('the Community’s licence on a write (T209)', () => {
  it('sends again with the accepted version once the text is accepted', async () => {
    registerLicenceAsker(async () => 't2');
    const send = vi.fn().mockRejectedValueOnce(asked).mockResolvedValueOnce('scritta');
    await expect(withCommunityLicence(send)).resolves.toBe('scritta');
    expect(send.mock.calls).toEqual([[undefined], ['t2']]);
  });

  it('fails with its own words when the text is declined, and sends nothing more', async () => {
    registerLicenceAsker(async () => null);
    const send = vi.fn().mockRejectedValue(asked);
    await expect(withCommunityLicence(send)).rejects.toMatchObject({ message: LICENCE_DECLINED });
    expect(send).toHaveBeenCalledTimes(1);
  });

  it('asks again, once, when the version changed between the question and the second send', async () => {
    const asks = vi.fn().mockResolvedValueOnce('t2').mockResolvedValueOnce('t3');
    registerLicenceAsker(asks);
    const t3 = { status: 409, data: { richiedeTesto: { ...TEXT, id: 't3', versione: 3 } } };
    const send = vi.fn().mockRejectedValueOnce(asked).mockRejectedValueOnce(t3).mockResolvedValueOnce('scritta');
    await expect(withCommunityLicence(send)).resolves.toBe('scritta');
    expect(send.mock.calls).toEqual([[undefined], ['t2'], ['t3']]);
  });

  it('gives the Forum’s callers the words of a declined licence', () => {
    expect(forumWriteFailure({ status: 409, message: LICENCE_DECLINED, data: { error: 'licence_declined' } }, 'Impossibile pubblicare la risposta.')).toBe(LICENCE_DECLINED);
  });

  it('leaves any other failure as it is, a card’s notice and a plain conflict included', async () => {
    const other = { status: 409, data: { detail: 'La discussione è chiusa' } };
    await expect(withCommunityLicence(() => Promise.reject(other))).rejects.toBe(other);
    expect(licenceAsked({ status: 409, data: { richiedeTesto: { ...TEXT, chiave: 'PROPOSTA_SCHEDA' } } })).toBeNull();
    expect(licenceAsked({ status: 400, data: { richiedeTesto: TEXT } })).toBeNull();
  });
});
