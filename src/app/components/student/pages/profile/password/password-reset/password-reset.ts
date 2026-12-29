import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { StudentService } from '../../../../../../services/student.service';

@Component({
  selector: 'app-password-reset',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './password-reset.html',
  styleUrl: './password-reset.css',
})
export class StudentPasswordReset {
  currentPassword = '';
  newPassword = '';
  confirmPassword = '';
  loading = false;
  showCurrentPassword = false;
  showNewPassword = false;
  showConfirmPassword = false;

  errors: { currentPassword?: string; newPassword?: string; confirmPassword?: string } = {};

  toast: { show: boolean; message: string; type: 'success' | 'error' } = {
    show: false,
    message: '',
    type: 'success',
  };

  strengthColors = ['bg-red-400', 'bg-orange-400', 'bg-yellow-400', 'bg-green-500'];
  strengthTextColors = ['text-red-500', 'text-orange-500', 'text-yellow-600', 'text-green-600'];

  constructor(private studentService: StudentService, private router: Router) {}

  get passwordStrength(): number {
    const p = this.newPassword;
    if (!p) return 0;
    let score = 0;
    if (p.length >= 6) score++;
    if (p.length >= 10) score++;
    if (/[A-Z]/.test(p) && /[0-9]/.test(p)) score++;
    if (/[^A-Za-z0-9]/.test(p)) score++;
    return Math.min(score, 4);
  }

  get strengthLabel(): string {
    return ['Weak', 'Fair', 'Good', 'Strong'][this.passwordStrength - 1] ?? '';
  }

  validate(): boolean {
    this.errors = {};

    if (!this.currentPassword) {
      this.errors.currentPassword = 'Current password is required.';
    }

    if (!this.newPassword || this.newPassword.length < 6) {
      this.errors.newPassword = 'Password must be at least 6 characters.';
    }

    if (!this.confirmPassword) {
      this.errors.confirmPassword = 'Please confirm your password.';
    } else if (this.newPassword !== this.confirmPassword) {
      this.errors.confirmPassword = 'Passwords do not match.';
    }

    // Check if new password is same as current
    if (this.currentPassword && this.newPassword && this.currentPassword === this.newPassword) {
      this.errors.newPassword = 'New password cannot be the same as current password.';
    }

    return Object.keys(this.errors).length === 0;
  }

  onChangePassword(): void {
    if (!this.validate()) return;

    this.loading = true;
    const payload = {
      current_password: this.currentPassword,
      new_password: this.newPassword,
      confirm_password: this.confirmPassword
    };

    this.studentService.changePassword(payload).subscribe({
      next: () => {
        this.loading = false;
        this.showToast('Password updated successfully!', 'success');
        this.currentPassword = '';
        this.newPassword = '';
        this.confirmPassword = '';
        setTimeout(() => this.router.navigate(['/student/dashboard']), 2000);
      },
      error: (err) => {
        this.loading = false;

        // Handle validation errors from API
        if (err?.error?.errors) {
          this.errors = err.error.errors;
        } else if (err?.error?.message) {
          if (err.error.message === 'Current password is incorrect') {
            this.errors.currentPassword = 'Current password is incorrect.';
          } else {
            this.showToast(err.error.message, 'error');
          }
        } else {
          this.showToast('Failed to update password. Please try again.', 'error');
        }
      },
    });
  }

  showToast(message: string, type: 'success' | 'error'): void {
    this.toast = { show: true, message, type };
    setTimeout(() => (this.toast.show = false), 3500);
  }

  goBack(): void {
    this.router.navigate(['/student/dashboard']);
  }
}
