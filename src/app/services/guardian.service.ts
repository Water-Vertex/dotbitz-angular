import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable, throwError } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { environment } from '../../environments/environment';

@Injectable({
  providedIn: 'root',
})
export class GuardianService {
  private GuardianApiUrl = environment.GuardianApiUrl;

  constructor(private http: HttpClient) {}

  // Get headers with token
  private getHeaders(): HttpHeaders {
    const token = localStorage.getItem('token') || '';
    return new HttpHeaders({
      'Content-Type': 'application/json',
      'Accept': 'application/json',
      'Authorization': `Bearer ${token}`,
    });
  }

  // Get token helper method
  private getToken(): string | null {
    return localStorage.getItem('token') || null;
  }

  // Fetch currently logged-in guardian profile
  getProfile(): Observable<any> {
    return this.http.get(this.GuardianApiUrl, {
      headers: this.getHeaders(),
    });
  }

  updateProfile(data: any): Observable<any> {
    return this.http.put(`${this.GuardianApiUrl}/profile/update`, data, {
      headers: this.getHeaders(),
    });
  }

  getGuardianStudents(): Observable<any> {
    return this.http.get(`${this.GuardianApiUrl}/checkout/guardian`, {
      headers: this.getHeaders(),
    });
  }

  getCheckoutGuardianStudents(id:number): Observable<any> {
    return this.http.get(`${this.GuardianApiUrl}/checkout/guardian/students/${id}`, {
      headers: this.getHeaders(),
    });
  }

  getAllGuardians(): Observable<any> {
    return this.http.get(`${environment.AdminApiUrl}/guardians`, {
      headers: this.getHeaders(),
    });
  }

  /**
   * Reset Password with token (for forgot password flow)
   * This is used when user clicks the reset link from email
   */
  resetPassword(data: {
    token?: string;
    email?: string;
    new_password: string;
    confirm_password: string;
  }): Observable<any> {
    // Transform to match API expectations
    const payload: any = {
      password: data.new_password,
      password_confirmation: data.confirm_password
    };

    if (data.token) {
      payload.token = data.token;
    }

    if (data.email) {
      payload.email = data.email;
    }

    return this.http.post(`${this.GuardianApiUrl}/reset-password`, payload, {
      headers: this.getHeaders()
    }).pipe(
      catchError(err => {
        console.error('Password Reset Error:', err);
        return throwError(() => err);
      })
    );
  }

  /**
   * Change guardian password while logged in
   * This is used when user is already logged in and wants to change password
   */
  changePassword(data: {
      current_password: string;
      new_password: string;
      confirm_password: string;
  }): Observable<any> {
      const token = this.getToken();

      if (!token) {
        console.error('No token found! User might not be logged in.');
        return throwError(() => new Error('No authentication token found'));
      }

      let headers = new HttpHeaders({
          'Accept': 'application/json',
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
      });

      // Transform to match API expectations
      const payload = {
          current_password: data.current_password,
          new_password: data.new_password,
          confirm_password: data.confirm_password
      };

      return this.http.post(`${this.GuardianApiUrl}/change-password`, payload, { headers }).pipe(
        catchError(err => {
          console.error('Change Password Error:', err);
          return throwError(() => err);
        })
      );
  }

  /**
   * Alias for changePassword (for backward compatibility)
   */
  guardianChangePassword(data: {
      current_password: string;
      new_password: string;
      confirm_password: string;
  }): Observable<any> {
      return this.changePassword(data);
  }

  /**
   * Forgot password - send reset link to email
   */
  forgotPassword(data: { email: string }): Observable<any> {
    return this.http.post(`${this.GuardianApiUrl}/forgot-password`, data).pipe(
      catchError(err => {
        console.error('Forgot Password Error:', err);
        return throwError(() => err);
      })
    );
  }

  /**
   * Validate reset token
   */
  validateToken(data: { token: string; email: string }): Observable<any> {
    return this.http.post(`${this.GuardianApiUrl}/validate-token`, data).pipe(
      catchError(err => {
        console.error('Validate Token Error:', err);
        return throwError(() => err);
      })
    );
  }
}
