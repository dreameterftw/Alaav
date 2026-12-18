export interface ColdRegionCity {
  name: { en: string; hi: string }
  state: { en: string; hi: string }
  lat: number
  lon: number
}

export const COLD_REGION_CITIES: ColdRegionCity[] = [
  { name: { en: 'Srinagar', hi: 'श्रीनगर' }, state: { en: 'Jammu and Kashmir', hi: 'जम्मू और कश्मीर' }, lat: 34.0837, lon: 74.7973 },
  { name: { en: 'Leh', hi: 'लेह' }, state: { en: 'Ladakh', hi: 'लद्दाख' }, lat: 34.1526, lon: 77.5771 },
  { name: { en: 'Shimla', hi: 'शिमला' }, state: { en: 'Himachal Pradesh', hi: 'हिमाचल प्रदेश' }, lat: 31.1048, lon: 77.1734 },
  { name: { en: 'Manali', hi: 'मनाली' }, state: { en: 'Himachal Pradesh', hi: 'हिमाचल प्रदेश' }, lat: 32.2396, lon: 77.1887 },
  { name: { en: 'Dharamshala', hi: 'धर्मशाला' }, state: { en: 'Himachal Pradesh', hi: 'हिमाचल प्रदेश' }, lat: 32.219, lon: 76.3234 },
  { name: { en: 'Dehradun', hi: 'देहरादून' }, state: { en: 'Uttarakhand', hi: 'उत्तराखंड' }, lat: 30.3165, lon: 78.0322 },
  { name: { en: 'Nainital', hi: 'नैनीताल' }, state: { en: 'Uttarakhand', hi: 'उत्तराखंड' }, lat: 29.3919, lon: 79.4542 },
  { name: { en: 'Amritsar', hi: 'अमृतसर' }, state: { en: 'Punjab', hi: 'पंजाब' }, lat: 31.634, lon: 74.8723 },
  { name: { en: 'Chandigarh', hi: 'चंडीगढ़' }, state: { en: 'Chandigarh', hi: 'चंडीगढ़' }, lat: 30.7333, lon: 76.7794 },
  { name: { en: 'Jaipur', hi: 'जयपुर' }, state: { en: 'Rajasthan', hi: 'राजस्थान' }, lat: 26.9124, lon: 75.7873 },
  { name: { en: 'Delhi', hi: 'दिल्ली' }, state: { en: 'Delhi', hi: 'दिल्ली' }, lat: 28.6139, lon: 77.209 },
  { name: { en: 'Gangtok', hi: 'गंगटोक' }, state: { en: 'Sikkim', hi: 'सिक्किम' }, lat: 27.3389, lon: 88.6065 },
]
