const { readFileSync } = require('node:fs')
const assert = require('node:assert/strict')
const { after, before, test } = require('node:test')
const {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
} = require('@firebase/rules-unit-testing')
const {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} = require('firebase/firestore')

const projectId = 'demo-quietly-creation'
let environment

function booking(customerId, status = 'pending') {
  return {
    customerId,
    customerName: 'Customer Example',
    customerEmail: `${customerId}@example.com`,
    customerPhone: '8194018002',
    serviceId: 'nail-art',
    serviceName: 'Nail Art',
    appointmentDate: '2030-01-05',
    preferredTime: '10:00',
    specialInstructions: '',
    referenceImagePath: null,
    status,
    createdAt: new Date(),
    updatedAt: new Date(),
  }
}

before(async () => {
  environment = await initializeTestEnvironment({
    projectId,
    firestore: { rules: readFileSync('firestore.rules', 'utf8') },
  })
  await environment.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore()
    await setDoc(doc(db, 'bookings', 'owner-booking-00000001'), booking('customer-1'))
    await setDoc(doc(db, 'bookings', 'other-booking-00000002'), booking('customer-2'))
    await setDoc(doc(db, 'bookings', 'completed-booking-0000001'), booking('customer-1', 'completed'))
    await setDoc(doc(db, 'reviews', 'customer-1-review'), {
      bookingId: 'completed-booking-0000001', customerId: 'customer-1', serviceId: 'nail-art',
      serviceName: 'Nail Art', authorName: 'Customer Example', rating: 5, title: 'Lovely',
      text: 'A completed appointment review.', imagePaths: [], status: 'pending',
      verifiedBooking: true, createdAt: new Date(), updatedAt: new Date(),
    })
    await setDoc(doc(db, 'reviews', 'customer-2-review'), {
      bookingId: 'other-booking-00000002', customerId: 'customer-2', serviceId: 'nail-art',
      serviceName: 'Nail Art', authorName: 'Other Customer', rating: 4, title: '',
      text: 'Another customer review.', imagePaths: [], status: 'approved',
      verifiedBooking: true, createdAt: new Date(), updatedAt: new Date(),
    })
    await setDoc(doc(db, 'reviews', 'customer-2-pending-review'), {
      bookingId: 'other-booking-00000002', customerId: 'customer-2', serviceId: 'nail-art',
      serviceName: 'Nail Art', authorName: 'Other Customer', rating: 3, title: '',
      text: 'A private pending review.', imagePaths: [], status: 'pending',
      verifiedBooking: true, createdAt: new Date(), updatedAt: new Date(),
    })
    await setDoc(doc(db, 'services', 'published-service'), {
      categoryId: 'beauty-services',
      categoryName: 'Beauty Services',
      name: 'Published service',
      description: 'A real published service for rules checks.',
      durationMinutes: null,
      price: { amount: 1500, currency: 'INR' },
      coverImageURL: null,
      isPublished: true,
      sortOrder: 0,
      createdAt: new Date(),
      updatedAt: new Date(),
    })
    await setDoc(doc(db, 'services', 'draft-service'), {
      categoryId: 'beauty-services',
      categoryName: 'Beauty Services',
      name: 'Draft service',
      description: 'An unpublished service for rules checks.',
      durationMinutes: null,
      price: { amount: 1000, currency: 'INR' },
      coverImageURL: null,
      isPublished: false,
      sortOrder: 1,
      createdAt: new Date(),
      updatedAt: new Date(),
    })
    await setDoc(doc(db, 'settings', 'public'), {
      isPublished: true,
      displayName: 'Quietly Creation',
      contactPerson: 'Srishti Deshwal',
      phone: '8194018002',
      email: 'srishtideshwal99@gmail.com',
      businessHours: {},
      availableTimes: [],
      unavailableDates: [],
      serviceAreas: [],
      isBookingOpen: true,
      updatedAt: new Date(),
    })
    await setDoc(doc(db, 'settings', 'private'), {
      address: 'Private admin-only address',
      updatedAt: new Date(),
    })
  })
})

after(async () => {
  await environment?.cleanup()
})

test('customers can only read their own booking data and cannot mutate booking status', async () => {
  const db = environment.authenticatedContext('customer-1').firestore()
  await assertSucceeds(getDoc(doc(db, 'bookings', 'owner-booking-00000001')))
  await assertFails(getDoc(doc(db, 'bookings', 'other-booking-00000002')))
  await assertSucceeds(getDocs(query(
    collection(db, 'bookings'),
    where('customerId', '==', 'customer-1'),
  )))
  await assertFails(getDocs(collection(db, 'bookings')))
  await assertFails(setDoc(doc(db, 'bookings', 'customer-created-booking'), booking('customer-1')))
  await assertFails(updateDoc(doc(db, 'bookings', 'owner-booking-00000001'), { status: 'confirmed' }))
  await assertSucceeds(updateDoc(doc(db, 'bookings', 'owner-booking-00000001'), {
    cancellationRequest: {
      reason: 'Please cancel my request.',
      status: 'requested',
      requestedAt: serverTimestamp(),
    },
  }))
  await assertFails(updateDoc(doc(db, 'bookings', 'owner-booking-00000001'), {
    cancellationRequest: {
      reason: 'Changed request.',
      status: 'requested',
      requestedAt: serverTimestamp(),
    },
  }))
})

test('admins can read booking and customer data while customer access stays owner-scoped', async () => {
  const adminDb = environment.authenticatedContext('admin-1', { admin: true }).firestore()
  await assertSucceeds(getDocs(collection(adminDb, 'bookings')))
  await assertSucceeds(getDoc(doc(adminDb, 'bookings', 'other-booking-00000002')))
  await assertFails(updateDoc(doc(adminDb, 'bookings', 'other-booking-00000002'), { status: 'confirmed' }))
})

test('customers can read only published public settings and can identify an unconfigured settings document', async () => {
  const customerDb = environment.authenticatedContext('customer-1').firestore()
  const anonymousDb = environment.unauthenticatedContext().firestore()
  await assertSucceeds(getDoc(doc(customerDb, 'services', 'published-service')))
  await assertFails(getDoc(doc(customerDb, 'services', 'draft-service')))
  await assertFails(getDoc(doc(anonymousDb, 'settings', 'public')))
  await assertSucceeds(getDoc(doc(customerDb, 'settings', 'public')))
  await assertFails(getDoc(doc(customerDb, 'settings', 'private')))

  let publicSettings
  await environment.withSecurityRulesDisabled(async (context) => {
    const ref = doc(context.firestore(), 'settings', 'public')
    publicSettings = (await getDoc(ref)).data()
    await deleteDoc(ref)
  })

  try {
    const missingSettings = await assertSucceeds(getDoc(doc(customerDb, 'settings', 'public')))
    assert.equal(missingSettings.exists(), false)
  } finally {
    await environment.withSecurityRulesDisabled(async (context) => {
      await setDoc(doc(context.firestore(), 'settings', 'public'), publicSettings)
    })
  }
})

test('only admins can manage service and settings documents', async () => {
  const adminDb = environment.authenticatedContext('admin-1', { admin: true }).firestore()
  const customerDb = environment.authenticatedContext('customer-1').firestore()
  const service = {
    categoryId: 'beauty-services',
    categoryName: 'Beauty Services',
    name: 'Admin-created service',
    description: 'A service written under the admin claim.',
    durationMinutes: null,
    price: { amount: 2000, currency: 'INR' },
    coverImageURL: null,
    isPublished: false,
    sortOrder: 2,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  }
  await assertSucceeds(setDoc(doc(adminDb, 'services', 'admin-created'), service))
  await assertFails(setDoc(doc(customerDb, 'services', 'customer-created'), service))
  await assertSucceeds(setDoc(doc(adminDb, 'settings', 'private'), {
    address: 'Admin-only address',
    updatedAt: serverTimestamp(),
  }, { merge: true }))
  await assertSucceeds(setDoc(doc(adminDb, 'gallery', 'admin-gallery-entry'), {
    title: 'Admin gallery image',
    description: 'A gallery record.',
    altText: 'A beauty image',
    imageURL: 'https://storage.example.com/gallery/image.jpg',
    storagePath: 'gallery/admin-1/item-1/image.jpg',
    categoryId: 'beauty-services',
    status: 'draft',
    isFeatured: false,
    sortOrder: 0,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  }))
})

test('reviews are private to their customer until approved and only admins can moderate', async () => {
  const ownerDb = environment.authenticatedContext('customer-1').firestore()
  const otherDb = environment.authenticatedContext('customer-2').firestore()
  const anonymousDb = environment.unauthenticatedContext().firestore()
  const adminDb = environment.authenticatedContext('admin-1', { admin: true }).firestore()

  await assertSucceeds(getDoc(doc(ownerDb, 'reviews', 'customer-1-review')))
  await assertFails(getDoc(doc(otherDb, 'reviews', 'customer-1-review')))
  await assertFails(getDocs(query(collection(ownerDb, 'reviews'), where('customerId', '==', 'customer-2'))))
  await assertFails(getDoc(doc(anonymousDb, 'reviews', 'customer-2-review')))
  await assertFails(setDoc(doc(ownerDb, 'reviews', 'forged-review'), {
    bookingId: 'completed-booking-0000001', customerId: 'customer-1', status: 'approved', rating: 5,
  }))
  await assertFails(updateDoc(doc(ownerDb, 'reviews', 'customer-1-review'), { status: 'approved' }))
  await assertSucceeds(updateDoc(doc(adminDb, 'reviews', 'customer-1-review'), { status: 'approved' }))
  await assertSucceeds(deleteDoc(doc(adminDb, 'reviews', 'customer-1-review')))
})
