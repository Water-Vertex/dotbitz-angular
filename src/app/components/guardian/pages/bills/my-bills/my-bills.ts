import { Component, OnInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { OrderService } from '../../../../../services/order.service';
import { ToastService } from '../../../../../services/toast.service';

@Component({
  selector: 'app-guardian-my-bills',
  standalone: true,
  imports: [CommonModule, RouterModule],
  templateUrl: './my-bills.html',
})
export class GuardianMyBills implements OnInit {

  bills: any[] = [];
  loading = false;
  selectedOrder: any = null;
  errorMessage: string = '';

  constructor(
    private orderService: OrderService,
    private toastService: ToastService,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.loadBills();
  }

  loadBills(): void {
    this.loading = true;
    this.errorMessage = '';

    this.orderService.getGuardianBills().subscribe({
      next: (res: any) => {
        console.log('📦 Bills response:', res);

        if (res.success && res.data) {
          this.bills = res.data;
          console.log('✅ Bills loaded:', this.bills.length);
        } else {
          this.bills = [];
          this.errorMessage = res.message || 'No bills found.';
        }
        this.loading = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('❌ Error loading bills:', err);
        this.loading = false;
        this.errorMessage = err.error?.message || 'Failed to load bills.';
        this.toastService.error('Error', this.errorMessage);
        this.cdr.detectChanges();
      }
    });
  }

  // ✅ FIXED: View detail - use the bill data directly, don't fetch again
  viewDetail(bill: any): void {
    console.log('📋 Viewing bill:', bill);

    // Use the bill data directly from the list
    this.selectedOrder = {
      id: bill.id,
      order_number: bill.order_number,
      student_name: bill.student_name || 'N/A',
      student_email: bill.student_email || 'N/A',
      guardian_name: bill.guardian_name || 'N/A',
      guardian_email: bill.guardian_email || 'N/A',
      course_name: bill.course_name || 'N/A',
      courses: bill.courses || [{ course_name: bill.course_name || 'N/A', price: bill.total_amount || 0 }],
      total_amount: bill.total_amount || 0,
      sub_amount: bill.sub_amount || bill.total_amount || 0,
      discount: bill.discount || 0,
      coupon_code: bill.coupon_code,
      payment_method: bill.payment_method || 'N/A',
      status: bill.status || 'pending',
      payment_status: bill.payment_status || 'pending',
      ordered_at: bill.ordered_at || bill.created_at,
      paid_at: bill.paid_at,
      created_at: bill.created_at,
    };

    this.cdr.detectChanges();
  }

  closeDetail(): void {
    this.selectedOrder = null;
  }

  getStatusClass(status: string): string {
    const statusMap: { [key: string]: string } = {
      'completed': 'bg-green-100 text-green-700',
      'paid': 'bg-green-100 text-green-700',
      'succeeded': 'bg-green-100 text-green-700',
      'pending': 'bg-yellow-100 text-yellow-700',
      'initiated': 'bg-yellow-100 text-yellow-700',
      'cancelled': 'bg-red-100 text-red-700',
      'canceled': 'bg-red-100 text-red-700',
      'failed': 'bg-red-100 text-red-700',
      'expired': 'bg-gray-100 text-gray-600',
      'refunded': 'bg-purple-100 text-purple-700',
    };
    return statusMap[status?.toLowerCase()] || 'bg-gray-100 text-gray-600';
  }

  getPaymentStatusClass(status: string): string {
    const statusMap: { [key: string]: string } = {
      'succeeded': 'bg-green-100 text-green-700',
      'paid': 'bg-green-100 text-green-700',
      'pending': 'bg-yellow-100 text-yellow-700',
      'failed': 'bg-red-100 text-red-700',
      'refunded': 'bg-purple-100 text-purple-700',
      'cancelled': 'bg-red-100 text-red-700',
    };
    return statusMap[status?.toLowerCase()] || 'bg-gray-100 text-gray-600';
  }

  formatCurrency(amount: number): string {
    return '$' + Number(amount || 0).toFixed(2);
  }

  formatDate(date: string): string {
    if (!date) return 'N/A';
    return new Date(date).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  downloadInvoice(orderId: number): void {
    if (!orderId) {
      this.toastService.info('Warning', 'No invoice available.');
      return;
    }
    this.orderService.downloadInvoice(orderId, 'guardian');
  }

  getOrderStatusIcon(status: string): string {
    const iconMap: { [key: string]: string } = {
      'completed': 'fa-check-circle',
      'paid': 'fa-check-circle',
      'succeeded': 'fa-check-circle',
      'pending': 'fa-clock',
      'initiated': 'fa-clock',
      'cancelled': 'fa-times-circle',
      'canceled': 'fa-times-circle',
      'failed': 'fa-exclamation-circle',
      'expired': 'fa-hourglass-end',
      'refunded': 'fa-undo-alt',
    };
    return iconMap[status?.toLowerCase()] || 'fa-circle';
  }

  getCourseCount(bill: any): number {
    return bill.courses?.length || 0;
  }
}
