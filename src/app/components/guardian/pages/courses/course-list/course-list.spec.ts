import { ComponentFixture, TestBed } from '@angular/core/testing';

import { GuardianCourseList } from './course-list';

describe('GuardianCourseList', () => {
  let component: GuardianCourseList;
  let fixture: ComponentFixture<GuardianCourseList>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [GuardianCourseList]
    })
    .compileComponents();

    fixture = TestBed.createComponent(GuardianCourseList);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
