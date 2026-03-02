const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');
const path = require('path');
require('dotenv').config({ path: '.env.local' });

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
);

async function seedData() {
  console.log('Veriler Supabase\'e aktarılıyor...');

  try {
    const campaignsPath = path.join(__dirname, 'campaigns.json');
    const campaignsData = JSON.parse(fs.readFileSync(campaignsPath, 'utf-8'));
    
    const { error: campaignsError } = await supabase.from('campaigns').insert(campaignsData);
    if (campaignsError) {
      console.error('Kampanya ekleme hatası:', campaignsError);
    } else {
      console.log(`${campaignsData.length} kampanya başarıyla eklendi!`);
    }

    const creatorsPath = path.join(__dirname, 'creators.json');
    const creatorsData = JSON.parse(fs.readFileSync(creatorsPath, 'utf-8'));
    
    const { error: creatorsError } = await supabase.from('creators').insert(creatorsData);
    if (creatorsError) {
      console.error('İçerik üreticisi ekleme hatası:', creatorsError);
    } else {
      console.log(`${creatorsData.length} içerik üreticisi başarıyla eklendi!`);
    }

    console.log('Tüm işlemler tamamlandı!');
  } catch (error) {
    console.error('Bir hata oluştu:', error);
  }
}

seedData();