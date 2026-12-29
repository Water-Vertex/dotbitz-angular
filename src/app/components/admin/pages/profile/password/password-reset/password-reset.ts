import { Component, OnInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule, AbstractControl, ValidationErrors } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../../../../../services/auth.service';
import { ToastService } from '../../../../../../services/toast.service';

@Component({
  selector: 'app-admin-password-reset',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './password-reset.html',
})
export class AdminPasswordReset implements OnInit {
  changePasswordForm: FormGroup;
  isLoading = false;
  showCurrentPassword = false;
  showNewPassword = false;
  showConfirmPassword = false;

  passwordStrength: 'weak' | 'medium' | 'strong' = 'weak';
  passwordStrengthPercentage = 0;

  passwordMatchValidator(control: AbstractControl): ValidationErrors | null {
    const newPassword = control.get('newPassword');
    const confirmPassword = control.get('confirmPassword');

    if (newPassword && confirmPassword && newPassword.value !== confirmPassword.value) {
      confirmPassword.setErrors({ passwordMismatch: true });
      return { passwordMismatch: true };
    }
    return null;
  }

  constructor(
    private fb: FormBuilder,
    private authService: AuthService,
    private router: Router,
    private toastService: ToastService,
    private cdr: ChangeDetectorRef
  ) {
    this.changePasswordForm = this.fb.group({
      currentPassword: ['', [Validators.required]],
      newPassword: ['', [Validators.required, Validators.minLength(6)]],
      confirmPassword: ['', [Validators.required]],
    }, { validators: this.passwordMatchValidator });

    this.changePasswordForm.get('newPassword')?.valueChanges.subscribe((value) => {
      if (value) {
        this.updatePasswordStrength(value);
      }
    });
  }

  ngOnInit(): void {
    // Check if user is logged in
    if (!this.authService.isLoggedIn()) {
      this.toastService.error('Error', 'Please login first.');
      setTimeout(() => {
        this.router.navigate(['/admin/login']);
      }, 1000);
      return;
    }
  }

  onChangePassword(): void {
    if (this.changePasswordForm.valid) {
      this.isLoading = true;
      this.cdr.detectChanges();

      const currentPassword = this.changePasswordForm.get('currentPassword')?.value;
      const newPassword = this.changePasswordForm.get('newPassword')?.value;
      const confirmPassword = this.changePasswordForm.get('confirmPassword')?.value;

      // Check if new password is same as current
      if (currentPassword === newPassword) {
        this.toastService.error('Error', 'New password cannot be the same as current password.');
        this.isLoading = false;
        this.cdr.detectChanges();
        return;
      }

      this.authService.adminChangePassword({
        current_password: currentPassword,
        new_password: newPassword,
        confirm_password: confirmPassword
      }).subscribe({
        next: (response: any) => {
          if (response.success) {
            this.toastService.success(
              'Success!',
              response.message || 'Your password has been changed successfully.'
            );
            setTimeout(() => {
              this.router.navigate(['/admin/dashboard']);
            }, 2000);
          } else {
            this.toastService.error(
              'Failed',
              response.message || 'Unable to change password. Please try again.'
            );
          }
          this.isLoading = false;
          this.cdr.detectChanges();
        },
        error: (error) => {
          console.error('Change password error:', error);

          let errorMessage = 'Failed to change password. Please try again.';
          if (error.status === 401) {
            errorMessage = 'Unauthorized. Please login again.';
          } else if (error.status === 400) {
            if (error.error?.message === 'Current password is incorrect') {
              errorMessage = 'Current password is incorrect.';
            } else {
              errorMessage = error.error?.message || 'Invalid request.';
            }
          } else if (error.status === 422) {
            errorMessage = 'Validation error. Please check your inputs.';
            if (error.error?.errors) {
              const errors = error.error.errors;
              if (errors.current_password) {
                errorMessage = errors.current_password[0];
              } else if (errors.new_password) {
                errorMessage = errors.new_password[0];
              }
            }
          } else if (error.error?.message) {
            errorMessage = error.error.message;
          }

          this.toastService.error('Failed', errorMessage);
          this.isLoading = false;
          this.cdr.detectChanges();
        },
      });
    } else {
      Object.keys(this.changePasswordForm.controls).forEach((key) =>
        this.changePasswordForm.get(key)?.markAsTouched(),
      );
    }
  }

  private updatePasswordStrength(password: string): void {
    let score = 0;

    if (password.length >= 6) score++;
    if (password.length >= 10) score++;
    if (/[a-z]/.test(password)) score++;
    if (/[A-Z]/.test(password)) score++;
    if (/[0-9]/.test(password)) score++;
    if (/[^a-zA-Z0-9]/.test(password)) score++;

    const maxScore = 7;
    this.passwordStrengthPercentage = Math.min((score / maxScore) * 100, 100);

    if (this.passwordStrengthPercentage < 40) {
      this.passwordStrength = 'weak';
    } else if (this.passwordStrengthPercentage < 70) {
      this.passwordStrength = 'medium';
    } else {
      this.passwordStrength = 'strong';
    }

    this.cdr.detectChanges();
  }

  toggleCurrentPasswordVisibility(): void {
    this.showCurrentPassword = !this.showCurrentPassword;
    this.cdr.detectChanges();
  }

  toggleNewPasswordVisibility(): void {
    this.showNewPassword = !this.showNewPassword;
    this.cdr.detectChanges();
  }

  toggleConfirmPasswordVisibility(): void {
    this.showConfirmPassword = !this.showConfirmPassword;
    this.cdr.detectChanges();
  }

  navigateToDashboard(): void {
    this.router.navigate(['/admin/dashboard']);
  }
}
