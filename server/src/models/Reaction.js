// [Kişi A] Reaction (Sergideki tek bir esere bırakılan tepki) Mongoose şeması — PDF Bölüm 5
// Alanlar: exhibition (Exhibition ref, index), itemKey ('met:<id>' veya 'user:<id>'),
// voterKey ('u:<userId>' veya misafir için 'v:<visitorId>'), type ('moving' | 'surprising' | 'thoughtful').
// Unique compound index: { exhibition: 1, itemKey: 1, voterKey: 1 }. timestamps: true açık olmalı.
