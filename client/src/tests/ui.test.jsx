// Component tests for core UI primitives: Button, Input, Pagination, Modal, and ErrorBoundary.
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import Button from '../components/ui/Button.jsx';
import ErrorBoundary from '../components/ui/ErrorBoundary.jsx';
import Input from '../components/ui/Input.jsx';
import Modal from '../components/ui/Modal.jsx';
import Pagination from '../components/ui/Pagination.jsx';
import SearchBar from '../components/collection/SearchBar.jsx';

describe('Button', () => {
  it('renders a disabled busy button while loading', () => {
    render(<Button loading>Saving</Button>);
    const btn = screen.getByRole('button', { name: /saving/i });
    expect(btn).toBeDisabled();
    expect(btn).toHaveAttribute('aria-busy', 'true');
  });

  it('renders a router link when "to" is provided', () => {
    render(
      <MemoryRouter>
        <Button to="/explore">Explore</Button>
      </MemoryRouter>
    );
    const link = screen.getByRole('link', { name: 'Explore' });
    expect(link).toHaveAttribute('href', '/explore');
  });
});

describe('Input', () => {
  it('associates label with input and swaps hint for error when invalid', () => {
    const { rerender } = render(<Input label="Title" hint="3–80 characters" />);
    const input = screen.getByLabelText('Title');
    expect(screen.getByText('3–80 characters')).toBeInTheDocument();
    expect(input).not.toHaveAttribute('aria-invalid');

    rerender(<Input label="Title" hint="3–80 characters" error="Title is required." />);
    expect(screen.queryByText('3–80 characters')).not.toBeInTheDocument();
    expect(screen.getByText('Title is required.')).toBeInTheDocument();
    expect(input).toHaveAttribute('aria-invalid', 'true');
  });
});

describe('Pagination', () => {
  it('renders nothing when everything fits on one page', () => {
    const { container } = render(
      <Pagination page={1} total={8} limit={12} onPageChange={vi.fn()} />
    );
    expect(container).toBeEmptyDOMElement();
  });

  it('navigates between pages and disables boundary buttons', async () => {
    const user = userEvent.setup();
    const onPageChange = vi.fn();
    render(<Pagination page={1} total={100} limit={10} onPageChange={onPageChange} />);

    expect(screen.getByRole('button', { name: /previous/i })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Page 1' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('button', { name: 'Page 10' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /next/i }));
    expect(onPageChange).toHaveBeenCalledWith(2);

    await user.click(screen.getByRole('button', { name: 'Page 10' }));
    expect(onPageChange).toHaveBeenCalledWith(10);
  });
});

describe('Modal', () => {
  it('opens in a portal, locks scroll, and closes on Escape or close button', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    const { rerender } = render(
      <Modal open={false} onClose={onClose} title="Delete exhibition">
        <p>Are you sure?</p>
      </Modal>
    );
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    rerender(
      <Modal open onClose={onClose} title="Delete exhibition">
        <p>Are you sure?</p>
      </Modal>
    );
    expect(screen.getByRole('dialog', { name: 'Delete exhibition' })).toBeInTheDocument();
    expect(document.body.style.overflow).toBe('hidden');

    await user.click(screen.getByRole('button', { name: 'Close' }));
    expect(onClose).toHaveBeenCalledTimes(1);

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(2);
  });
});

describe('ErrorBoundary', () => {
  it('catches render errors and renders the recovery screen', () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    function Broken() {
      throw new Error('render boom');
    }

    render(
      <ErrorBoundary>
        <Broken />
      </ErrorBoundary>
    );

    expect(screen.getByRole('heading', { name: /something went wrong/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /reload page/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /go to home/i })).toBeInTheDocument();
    errorSpy.mockRestore();
  });
});

describe('SearchBar external value updates', () => {
  it('syncs external value changes (e.g. movement preset) without bouncing onSearch("") back', async () => {
    const onSearch = vi.fn();
    const { rerender } = render(<SearchBar value="" onSearch={onSearch} allowEmpty />);

    rerender(<SearchBar value="monet" onSearch={onSearch} allowEmpty />);
    expect(screen.getByRole('searchbox')).toHaveValue('monet');

    // Wait a macrotask so any buggy 0ms debounce timer would have fired
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(onSearch).not.toHaveBeenCalled();
  });
});
