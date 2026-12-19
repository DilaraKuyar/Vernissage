// Component tests for exhibition social controls: LikeButton and CommentForm.
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import CommentForm from '../components/exhibitions/CommentForm.jsx';
import LikeButton from '../components/exhibitions/LikeButton.jsx';

describe('LikeButton', () => {
  it('shows count and toggles via onClick with aria-pressed', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    const { rerender } = render(<LikeButton liked={false} count={12} onClick={onClick} />);

    const btn = screen.getByRole('button', { name: /like/i });
    expect(btn).toHaveAttribute('aria-pressed', 'false');
    expect(btn).toHaveTextContent('12');

    await user.click(btn);
    expect(onClick).toHaveBeenCalledTimes(1);

    rerender(<LikeButton liked count={13} onClick={onClick} />);
    expect(screen.getByRole('button', { name: /liked/i })).toHaveAttribute('aria-pressed', 'true');
  });

  it('disables button and exposes reason as tooltip when disabledReason is set', () => {
    render(
      <LikeButton
        liked={false}
        count={0}
        onClick={vi.fn()}
        disabledReason="Publish the exhibition before liking."
      />
    );
    const btn = screen.getByRole('button');
    expect(btn).toBeDisabled();
    expect(btn).toHaveAttribute('title', 'Publish the exhibition before liking.');
  });
});

describe('CommentForm', () => {
  it('prompts logged-out visitors to log in', () => {
    render(
      <MemoryRouter initialEntries={['/exhibitions/abc']}>
        <CommentForm loggedIn={false} onSubmit={vi.fn()} />
      </MemoryRouter>
    );
    expect(screen.getByRole('link', { name: /log in to comment/i })).toHaveAttribute(
      'href',
      '/login'
    );
  });

  it('submits trimmed comment text and clears the textarea on success', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    render(
      <MemoryRouter>
        <CommentForm loggedIn onSubmit={onSubmit} />
      </MemoryRouter>
    );

    const textarea = screen.getByLabelText(/add a comment/i);
    const submit = screen.getByRole('button', { name: /post comment/i });
    expect(submit).toBeDisabled();

    await user.type(textarea, '   Wonderful curation!   ');
    expect(submit).toBeEnabled();
    await user.click(submit);

    expect(onSubmit).toHaveBeenCalledWith('Wonderful curation!');
    expect(textarea).toHaveValue('');
  });

  it('displays server field error when posting fails', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn().mockRejectedValue({
      isAxiosError: true,
      response: {
        status: 400,
        data: {
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Invalid comment',
            details: [{ path: 'text', message: 'Comment cannot be empty.' }],
          },
        },
      },
    });
    render(
      <MemoryRouter>
        <CommentForm loggedIn onSubmit={onSubmit} />
      </MemoryRouter>
    );

    await user.type(screen.getByLabelText(/add a comment/i), 'Hello');
    await user.click(screen.getByRole('button', { name: /post comment/i }));

    expect(await screen.findByText('Comment cannot be empty.')).toBeInTheDocument();
  });
});
