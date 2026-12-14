import { describe, expect, it, vi } from 'vitest';
import api, { authAPI } from './api';

describe('authAPI', () => {
  it('registers an account and returns the server response', async () => {
    const account = {
      username: 'context-user',
      email: 'context@example.com',
      password: 'secure-password',
    };
    const response = { data: { userId: 7, username: account.username } };
    const post = vi.spyOn(api, 'post').mockResolvedValue(response);

    await expect(
      authAPI.register(account.username, account.email, account.password)
    ).resolves.toEqual(response.data);
    expect(post).toHaveBeenCalledWith('/auth/register', account);

    post.mockRestore();
  });
});
