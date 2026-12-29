"""Put the app's own topics on data/hadith/index.json. Hadiths new to tools/hadith_topics.json have no topic yet."""
import json
plan = json.load(open('tools/hadith_topics.json'))
data = json.load(open('data/hadith/index.json'))
missing = 0
for item in data['items']:
    mine = plan['hadiths'].get(item[0], [])
    missing += not mine
    item[4] = [c['id'] for c in plan['topics'] if any(s['id'] in mine for s in c['subs'])] + mine
data['topics'] = plan['topics']
json.dump(data, open('data/hadith/index.json', 'w'), ensure_ascii=False, separators=(',', ':'))
print('topics applied; hadiths without a topic:', missing)
