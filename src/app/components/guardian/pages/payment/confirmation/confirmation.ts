import { Component, OnInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { OrderService } from '../../../../../services/order.service';
import { ToastService } from '../../../../../services/toast.service';

@Component({
  selector: 'app-guardian-confirmation',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './confirmation.html',  // ✅ Fixed: changed from checkout.html to confirmation.html
  styleUrls: ['./confirmation.css']
})
export class GuardianConfirmation implements OnInit {
  loading = true;
  paymentVerified = false;
  errorMessage = '';
  orderNumber = '';
  amountPaid: number = 0;
  paymentDate = new Date();
  orderId: number | null = null;
  userType: 'guardian' | 'student' = 'guardian';
  studentName: string = '';
  courseName: string = '';
  paymentMethod: string = '';

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private orderService: OrderService,
    private toastService: ToastService,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    // Determine user type from URL
    const url = this.router.url;
    this.userType = url.includes('guardian') ? 'guardian' : 'student';

    console.log('🔍 User Type:', this.userType);
    console.log('🔍 Current URL:', url);

    // Get query parameters
    const sessionId = this.route.snapshot.queryParamMap.get('session_id');
    const orderIdParam = this.route.snapshot.queryParamMap.get('order_id');

    console.log('📦 Session ID from URL:', sessionId);
    console.log('📦 Order ID from URL:', orderIdParam);

    // Check if we have the required parameters
    if (sessionId && orderIdParam) {
      const orderId = parseInt(orderIdParam, 10);
      if (!isNaN(orderId)) {
        this.orderId = orderId;
        this.verifyPayment(sessionId, orderId);
        return;
      }
    }

    // Try to get order_id from localStorage (fallback)
    const storedOrderId = localStorage.getItem('pending_order_id');
    if (storedOrderId && sessionId) {
      const orderId = parseInt(storedOrderId, 10);
      if (!isNaN(orderId)) {
        this.orderId = orderId;
        this.verifyPayment(sessionId, orderId);
        return;
      }
    }

    // If we have order_id but no session_id, check order status
    if (orderIdParam) {
      const orderId = parseInt(orderIdParam, 10);
      if (!isNaN(orderId)) {
        this.orderId = orderId;
        this.checkOrderStatus(orderId);
        return;
      }
    }

    // No valid parameters found
    this.loading = false;
    this.errorMessage = 'Invalid payment response. Please contact support.';
    this.toastService.error('Error', this.errorMessage);
    this.cdr.detectChanges();
  }

  verifyPayment(sessionId: string, orderId: number): void {
    console.log('🔄 Verifying payment with sessionId:', sessionId, 'orderId:', orderId);

    const verifyObservable = this.userType === 'guardian'
      ? this.orderService.verifyGuardianPayment(sessionId, orderId)
      : this.orderService.verifyPayment(sessionId, orderId);

    verifyObservable.subscribe({
      next: (res: any) => {
        console.log('✅ Payment verification response:', res);
        this.loading = false;

        if (res.success) {
          this.paymentVerified = true;
          const orderData = res.data?.order || res.data;

          this.orderNumber = orderData?.order_number || 'N/A';
          this.amountPaid = parseFloat(orderData?.total_amount || 0);
          this.orderId = orderData?.id || orderId;
          this.paymentMethod = orderData?.payment_method || '';

          if (orderData?.student) {
            this.studentName = `${orderData.student.first_name} ${orderData.student.last_name}`;
          }

          if (orderData?.course) {
            this.courseName = orderData.course.course_name;
          }

          if (orderData?.paid_at) {
            this.paymentDate = new Date(orderData.paid_at);
          } else if (orderData?.updated_at) {
            this.paymentDate = new Date(orderData.updated_at);
          }

          localStorage.setItem('payment_success', 'true');
          localStorage.setItem('last_order_id', this.orderId?.toString() || '');
          localStorage.setItem('user_type', this.userType);
          localStorage.removeItem('pending_order_id');
          localStorage.removeItem('pending_order_number');

          this.toastService.success('Success', 'Payment confirmed successfully!');
          console.log('✅ Payment verified successfully!');
        } else {
          this.errorMessage = res.message || 'Payment verification failed. Please contact support.';
          this.toastService.error('Error', this.errorMessage);
        }
        this.cdr.detectChanges();
      },
      error: (err: any) => {
        console.error('❌ Payment verification error:', err);
        this.loading = false;
        this.errorMessage = err.error?.message || 'Failed to verify payment. Please contact support.';
        this.toastService.error('Error', this.errorMessage);
        this.cdr.detectChanges();
      }
    });
  }

  checkOrderStatus(orderId: number): void {
    console.log('📊 Checking order status for orderId:', orderId);

    const statusObservable = this.userType === 'guardian'
      ? this.orderService.getGuardianPaymentStatus(orderId)
      : this.orderService.getPaymentStatus(orderId);

    statusObservable.subscribe({
      next: (res: any) => {
        console.log('📊 Order details response:', res);
        this.loading = false;

        if (res.success && res.data) {
          const order = res.data;

          if (order.payment_status === 'succeeded' || order.status === 'paid' || order.payment_status === 'paid') {
            this.paymentVerified = true;
            this.orderNumber = order.order_number;
            this.amountPaid = parseFloat(order.total_amount);
            this.orderId = order.id;
            this.paymentMethod = order.payment_method || '';
            this.paymentDate = order.paid_at ? new Date(order.paid_at) : new Date(order.updated_at);

            if (order.student) {
              this.studentName = `${order.student.first_name} ${order.student.last_name}`;
            }

            if (order.course) {
              this.courseName = order.course.course_name;
            }

            localStorage.setItem('payment_success', 'true');
            localStorage.setItem('user_type', this.userType);
            localStorage.removeItem('pending_order_id');
            localStorage.removeItem('pending_order_number');

            this.toastService.success('Success', 'Payment confirmed!');
          } else if (order.payment_status === 'pending' || order.payment_status === 'initiated') {
            this.errorMessage = 'Your payment is still pending. Please wait or contact support.';
            this.toastService.info('Pending', this.errorMessage);
          } else if (order.payment_status === 'failed') {
            this.errorMessage = 'Your payment failed. Please try again or contact support.';
            this.toastService.error('Failed', this.errorMessage);
          } else {
            this.errorMessage = 'Payment status is not confirmed. Please contact support.';
            this.toastService.info('Warning', this.errorMessage);
          }
        } else {
          this.errorMessage = 'Unable to fetch order details. Please contact support.';
          this.toastService.error('Error', this.errorMessage);
        }
        this.cdr.detectChanges();
      },
      error: (err: any) => {
        console.error('❌ Order details error:', err);
        this.loading = false;
        this.errorMessage = err.error?.message || 'Failed to fetch order details. Please contact support.';
        this.toastService.error('Error', this.errorMessage);
        this.cdr.detectChanges();
      }
    });
  }

  getDashboardRoute(): string {
    return this.userType === 'guardian' ? '/guardian/my-courses' : '/student/my-courses';
  }

  getOrdersRoute(): string {
    return this.userType === 'guardian' ? '/guardian/orders' : '/student/orders';
  }

  getCoursesRoute(): string {
    return this.userType === 'guardian' ? '/guardian/courses' : '/student/courses';
  }

  getCheckoutRoute(): string {
    return this.userType === 'guardian' ? '/guardian/checkout' : '/student/checkout';
  }

  goToCourses(): void {
    this.router.navigate([this.getDashboardRoute()]);
  }

  viewOrderDetails(): void {
    if (this.orderId) {
      this.router.navigate([this.getOrdersRoute(), this.orderId]);
    } else {
      this.goToCourses();
    }
  }

  downloadInvoice(): void {
    if (this.orderId) {
      this.orderService.downloadInvoice(this.orderId, this.userType);
      this.toastService.success('Success', 'Downloading invoice...');
    } else {
      this.toastService.info('Warning', 'No invoice available yet.');
    }
  }

  contactSupport(): void {
    const subject = encodeURIComponent(`Payment Issue - Order #${this.orderNumber}`);
    const body = encodeURIComponent(
      `Order Number: ${this.orderNumber}\n` +
      `Order ID: ${this.orderId}\n` +
      `Payment Amount: $${this.amountPaid}\n` +
      `User Type: ${this.userType}\n\n` +
      `Please help me with my payment issue.`
    );
    window.location.href = `mailto:support@yourdomain.com?subject=${subject}&body=${body}`;
  }

  retryPayment(): void {
    if (this.orderId) {
      this.router.navigate([this.getCheckoutRoute(), this.orderId]);
    } else {
      this.router.navigate([this.getCoursesRoute()]);
    }
  }

  cancelOrder(): void {
    if (!this.orderId) {
      this.toastService.info('Warning', 'No order to cancel.');
      return;
    }

    const cancelObservable = this.userType === 'guardian'
      ? this.orderService.cancelGuardianOrder(this.orderId)
      : this.orderService.cancelOrder(this.orderId);

    cancelObservable.subscribe({
      next: (res: any) => {
        this.toastService.success('Success', 'Order cancelled successfully.');
        this.router.navigate([this.getCoursesRoute()]);
      },
      error: (err: any) => {
        this.toastService.error('Error', 'Failed to cancel order. Please contact support.');
        console.error('Cancel order error:', err);
      }
    });
  }

  getPaymentMethodLabel(): string {
    const methods: { [key: string]: string } = {
      'stripe': 'Credit Card (Stripe)',
      'cash': 'Cash',
      'bank_transfer': 'Bank Transfer',
      'wallet': 'Wallet'
    };
    return methods[this.paymentMethod] || this.paymentMethod || 'Unknown';
  }
}
