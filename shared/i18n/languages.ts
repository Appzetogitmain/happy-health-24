/** English and the 22 scheduled languages of India. */
export const languages = [
  { code: 'en', name: 'English', english: 'English' },
  { code: 'hi', name: 'हिन्दी', english: 'Hindi' },
  { code: 'gu', name: 'ગુજરાતી', english: 'Gujarati' },
  { code: 'mr', name: 'मराठी', english: 'Marathi' },
  { code: 'bn', name: 'বাংলা', english: 'Bengali' },
  { code: 'ta', name: 'தமிழ்', english: 'Tamil' },
  { code: 'te', name: 'తెలుగు', english: 'Telugu' },
  { code: 'kn', name: 'ಕನ್ನಡ', english: 'Kannada' },
  { code: 'ml', name: 'മലയാളം', english: 'Malayalam' },
  { code: 'pa', name: 'ਪੰਜਾਬੀ', english: 'Punjabi' },
  { code: 'or', name: 'ଓଡ଼ିଆ', english: 'Odia' },
  { code: 'as', name: 'অসমীয়া', english: 'Assamese' },
  { code: 'ur', name: 'اردو', english: 'Urdu' },
  { code: 'ne', name: 'नेपाली', english: 'Nepali' },
  { code: 'kok', name: 'कोंकणी', english: 'Konkani' },
  { code: 'mai', name: 'मैथिली', english: 'Maithili' },
  { code: 'doi', name: 'डोगरी', english: 'Dogri' },
  { code: 'brx', name: 'बड़ो', english: 'Bodo' },
  { code: 'sa', name: 'संस्कृतम्', english: 'Sanskrit' },
  { code: 'sat', name: 'ᱥᱟᱱᱛᱟᱲᱤ', english: 'Santali' },
  { code: 'mni', name: 'মৈতৈলোন্', english: 'Manipuri' },
  { code: 'ks', name: 'كٲشُر', english: 'Kashmiri' },
  { code: 'sd', name: 'سنڌي', english: 'Sindhi' },
] as const;

export type LanguageCode = (typeof languages)[number]['code'];
