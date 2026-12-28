/** Exam Pass lock screen on: an Exam Pass date is set and the learner has an account (guests still get the sign-up paywall) */
export const examLockOn = (access, user) => Boolean(access?.plan?.passUntil) && access?.state !== 'open' && Boolean(user) && !user.isGuest;
