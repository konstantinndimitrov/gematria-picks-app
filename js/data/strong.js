/* Strong winner (NHL), written by tools/strong.py: p = the home team's share, at = when it was saved (null: worked out later). */
const SW_DATA = {
 "season": {
  "n": 85,
  "k": 66,
  "games": 654
 },
 "games": {
  "anaheim-ducks-colorado-avalanche-2026-12-27": {
   "p": 0.4151,
   "at": "2026-12-27T18:36:29Z"
  },
  "anaheim-ducks-new-jersey-devils-2027-01-01": {
   "p": 0.437,
   "at": "2027-01-01T05:00:46Z"
  },
  "anaheim-ducks-toronto-maple-leafs-2026-12-29": {
   "p": 0.6057,
   "at": "2026-12-29T05:30:38Z"
  },
  "anaheim-ducks-vancouver-canucks-2026-12-16": {
   "p": 0.6952,
   "at": null
  },
  "anaheim-ducks-vegas-golden-knights-2026-12-22": {
   "p": 0.5437,
   "at": "2026-12-22T14:49:49Z"
  },
  "boston-bruins-edmonton-oilers-2026-12-30": {
   "p": 0.4648,
   "at": "2026-12-30T06:00:50Z"
  },
  "boston-bruins-florida-panthers-2026-12-15": {
   "p": 0.6059,
   "at": null
  },
  "boston-bruins-new-jersey-devils-2026-12-12": {
   "p": 0.4829,
   "at": null
  },
  "boston-bruins-new-york-islanders-2026-12-26": {
   "p": 0.55,
   "at": "2026-12-26T00:01:38Z"
  },
  "boston-bruins-philadelphia-flyers-2026-12-20": {
   "p": 0.5162,
   "at": null
  },
  "boston-bruins-st-louis-blues-2026-12-17": {
   "p": 0.5749,
   "at": null
  },
  "buffalo-sabres-anaheim-ducks-2026-12-12": {
   "p": 0.5766,
   "at": null
  },
  "buffalo-sabres-calgary-flames-2026-12-15": {
   "p": 0.5675,
   "at": null
  },
  "buffalo-sabres-detroit-red-wings-2026-12-28": {
   "p": 0.6249,
   "at": "2026-12-28T04:00:47Z"
  },
  "buffalo-sabres-los-angeles-kings-2026-12-20": {
   "p": 0.6657,
   "at": null
  },
  "buffalo-sabres-montreal-canadiens-2026-12-18": {
   "p": 0.5373,
   "at": null
  },
  "buffalo-sabres-new-jersey-devils-2026-12-26": {
   "p": 0.4732,
   "at": "2026-12-26T00:01:38Z"
  },
  "calgary-flames-san-jose-sharks-2026-12-29": {
   "p": 0.5713,
   "at": "2026-12-29T05:30:38Z"
  },
  "calgary-flames-vancouver-canucks-2026-12-26": {
   "p": 0.6216,
   "at": "2026-12-26T00:01:38Z"
  },
  "calgary-flames-winnipeg-jets-2026-12-31": {
   "p": 0.4516,
   "at": "2026-12-31T06:00:59Z"
  },
  "carolina-hurricanes-boston-bruins-2026-12-13": {
   "p": 0.721,
   "at": null
  },
  "carolina-hurricanes-nashville-predators-2027-01-02": {
   "p": 0.7586,
   "at": "2027-01-02T02:00:43Z"
  },
  "carolina-hurricanes-new-york-islanders-2026-12-11": {
   "p": 0.7665,
   "at": null
  },
  "carolina-hurricanes-pittsburgh-penguins-2026-12-26": {
   "p": 0.7188,
   "at": "2026-12-26T00:01:38Z"
  },
  "carolina-hurricanes-tampa-bay-lightning-2026-12-28": {
   "p": 0.6703,
   "at": "2026-12-28T04:00:47Z"
  },
  "chicago-blackhawks-boston-bruins-2027-01-01": {
   "p": 0.3894,
   "at": "2027-01-01T05:00:46Z"
  },
  "chicago-blackhawks-ottawa-senators-2026-12-20": {
   "p": 0.3558,
   "at": null
  },
  "chicago-blackhawks-philadelphia-flyers-2026-12-27": {
   "p": 0.414,
   "at": "2026-12-27T18:36:29Z"
  },
  "chicago-blackhawks-utah-mammoth-2026-12-12": {
   "p": 0.4086,
   "at": null
  },
  "chicago-blackhawks-vegas-golden-knights-2026-12-29": {
   "p": 0.4628,
   "at": "2026-12-29T05:30:38Z"
  },
  "colorado-avalanche-carolina-hurricanes-2026-12-18": {
   "p": 0.5629,
   "at": null
  },
  "colorado-avalanche-new-york-islanders-2026-12-16": {
   "p": 0.734,
   "at": null
  },
  "colorado-avalanche-seattle-kraken-2026-12-20": {
   "p": 0.7039,
   "at": null
  },
  "colorado-avalanche-st-louis-blues-2026-12-29": {
   "p": 0.6347,
   "at": "2026-12-29T05:30:38Z"
  },
  "colorado-avalanche-utah-mammoth-2026-12-14": {
   "p": 0.6559,
   "at": null
  },
  "colorado-avalanche-washington-capitals-2026-12-12": {
   "p": 0.635,
   "at": null
  },
  "columbus-blue-jackets-boston-bruins-2027-01-02": {
   "p": 0.5667,
   "at": "2027-01-02T02:00:43Z"
  },
  "columbus-blue-jackets-carolina-hurricanes-2026-12-15": {
   "p": 0.3416,
   "at": null
  },
  "columbus-blue-jackets-edmonton-oilers-2026-12-27": {
   "p": 0.3361,
   "at": "2026-12-27T18:36:29Z"
  },
  "columbus-blue-jackets-los-angeles-kings-2026-12-19": {
   "p": 0.536,
   "at": null
  },
  "columbus-blue-jackets-montreal-canadiens-2026-12-12": {
   "p": 0.517,
   "at": null
  },
  "columbus-blue-jackets-montreal-canadiens-2026-12-22": {
   "p": 0.4173,
   "at": "2026-12-22T14:49:49Z"
  },
  "columbus-blue-jackets-seattle-kraken-2026-12-17": {
   "p": 0.5502,
   "at": null
  },
  "columbus-blue-jackets-washington-capitals-2026-12-31": {
   "p": 0.5327,
   "at": "2026-12-31T06:00:59Z"
  },
  "dallas-stars-calgary-flames-2026-12-22": {
   "p": 0.6944,
   "at": "2026-12-22T14:49:49Z"
  },
  "dallas-stars-chicago-blackhawks-2027-01-02": {
   "p": 0.7667,
   "at": "2027-01-02T02:00:43Z"
  },
  "dallas-stars-new-york-rangers-2026-12-31": {
   "p": 0.6141,
   "at": "2026-12-31T06:00:59Z"
  },
  "dallas-stars-st-louis-blues-2026-12-12": {
   "p": 0.5917,
   "at": null
  },
  "dallas-stars-washington-capitals-2026-12-15": {
   "p": 0.5802,
   "at": null
  },
  "detroit-red-wings-carolina-hurricanes-2026-12-31": {
   "p": 0.3192,
   "at": "2026-12-31T06:00:59Z"
  },
  "detroit-red-wings-edmonton-oilers-2027-01-02": {
   "p": 0.3945,
   "at": "2027-01-02T02:00:43Z"
  },
  "detroit-red-wings-florida-panthers-2026-12-12": {
   "p": 0.3594,
   "at": null
  },
  "detroit-red-wings-los-angeles-kings-2026-12-15": {
   "p": 0.495,
   "at": null
  },
  "detroit-red-wings-new-york-rangers-2026-12-11": {
   "p": 0.499,
   "at": null
  },
  "detroit-red-wings-tampa-bay-lightning-2026-12-20": {
   "p": 0.4979,
   "at": null
  },
  "detroit-red-wings-toronto-maple-leafs-2026-12-22": {
   "p": 0.6403,
   "at": "2026-12-22T14:49:49Z"
  },
  "edmonton-oilers-anaheim-ducks-2026-12-20": {
   "p": 0.5842,
   "at": null
  },
  "edmonton-oilers-dallas-stars-2026-12-17": {
   "p": 0.5395,
   "at": null
  },
  "edmonton-oilers-utah-mammoth-2026-12-19": {
   "p": 0.6174,
   "at": null
  },
  "florida-panthers-buffalo-sabres-2026-12-30": {
   "p": 0.5454,
   "at": "2026-12-30T06:00:50Z"
  },
  "florida-panthers-calgary-flames-2026-12-19": {
   "p": 0.6576,
   "at": null
  },
  "florida-panthers-montreal-canadiens-2027-01-02": {
   "p": 0.4763,
   "at": "2027-01-02T02:00:43Z"
  },
  "florida-panthers-nashville-predators-2026-12-28": {
   "p": 0.5645,
   "at": "2026-12-28T04:00:47Z"
  },
  "florida-panthers-st-louis-blues-2026-12-21": {
   "p": 0.562,
   "at": null
  },
  "florida-panthers-tampa-bay-lightning-2026-12-26": {
   "p": 0.5276,
   "at": "2026-12-26T00:01:38Z"
  },
  "los-angeles-kings-new-jersey-devils-2027-01-02": {
   "p": 0.5335,
   "at": "2027-01-02T02:00:43Z"
  },
  "los-angeles-kings-toronto-maple-leafs-2026-12-30": {
   "p": 0.6698,
   "at": "2026-12-30T06:00:50Z"
  },
  "los-angeles-kings-utah-mammoth-2026-12-26": {
   "p": 0.5117,
   "at": "2026-12-26T00:01:38Z"
  },
  "los-angeles-kings-vancouver-canucks-2026-12-12": {
   "p": 0.635,
   "at": null
  },
  "minnesota-wild-anaheim-ducks-2026-12-18": {
   "p": 0.65,
   "at": null
  },
  "minnesota-wild-los-angeles-kings-2026-12-22": {
   "p": 0.6623,
   "at": "2026-12-22T14:49:49Z"
  },
  "minnesota-wild-montreal-canadiens-2026-12-19": {
   "p": 0.6131,
   "at": null
  },
  "minnesota-wild-st-louis-blues-2027-01-02": {
   "p": 0.5234,
   "at": "2027-01-02T02:30:40Z"
  },
  "minnesota-wild-toronto-maple-leafs-2026-12-15": {
   "p": 0.6804,
   "at": null
  },
  "minnesota-wild-vegas-golden-knights-2026-12-28": {
   "p": 0.5821,
   "at": "2026-12-28T04:00:47Z"
  },
  "minnesota-wild-winnipeg-jets-2026-12-12": {
   "p": 0.6236,
   "at": null
  },
  "minnesota-wild-winnipeg-jets-2026-12-26": {
   "p": 0.6103,
   "at": "2026-12-26T00:01:38Z"
  },
  "montreal-canadiens-columbus-blue-jackets-2026-12-29": {
   "p": 0.5862,
   "at": "2026-12-29T05:30:38Z"
  },
  "montreal-canadiens-dallas-stars-2026-12-27": {
   "p": 0.3998,
   "at": "2026-12-27T18:36:29Z"
  },
  "montreal-canadiens-edmonton-oilers-2026-12-14": {
   "p": 0.4549,
   "at": null
  },
  "montreal-canadiens-toronto-maple-leafs-2026-12-26": {
   "p": 0.6372,
   "at": "2026-12-26T00:01:38Z"
  },
  "nashville-predators-detroit-red-wings-2026-12-26": {
   "p": 0.5833,
   "at": "2026-12-26T00:01:38Z"
  },
  "nashville-predators-florida-panthers-2027-01-01": {
   "p": 0.501,
   "at": "2027-01-01T05:00:46Z"
  },
  "nashville-predators-seattle-kraken-2026-12-15": {
   "p": 0.6069,
   "at": null
  },
  "nashville-predators-winnipeg-jets-2026-12-22": {
   "p": 0.5509,
   "at": "2026-12-22T14:49:49Z"
  },
  "new-jersey-devils-boston-bruins-2026-12-19": {
   "p": 0.6059,
   "at": null
  },
  "new-jersey-devils-boston-bruins-2026-12-27": {
   "p": 0.6392,
   "at": "2026-12-27T18:36:29Z"
  },
  "new-jersey-devils-nashville-predators-2026-12-20": {
   "p": 0.5619,
   "at": null
  },
  "new-jersey-devils-new-york-rangers-2026-12-15": {
   "p": 0.6537,
   "at": null
  },
  "new-jersey-devils-toronto-maple-leafs-2026-12-17": {
   "p": 0.6912,
   "at": null
  },
  "new-york-islanders-boston-bruins-2026-12-22": {
   "p": 0.5061,
   "at": "2026-12-22T14:49:49Z"
  },
  "new-york-islanders-new-york-rangers-2026-12-20": {
   "p": 0.5451,
   "at": null
  },
  "new-york-islanders-ottawa-senators-2026-12-27": {
   "p": 0.4034,
   "at": "2026-12-27T18:36:29Z"
  },
  "new-york-islanders-washington-capitals-2026-12-30": {
   "p": 0.4764,
   "at": "2026-12-30T06:00:50Z"
  },
  "new-york-rangers-columbus-blue-jackets-2026-12-13": {
   "p": 0.6122,
   "at": null
  },
  "new-york-rangers-detroit-red-wings-2026-12-29": {
   "p": 0.6227,
   "at": "2026-12-29T05:30:38Z"
  },
  "new-york-rangers-nashville-predators-2026-12-18": {
   "p": 0.5209,
   "at": null
  },
  "new-york-rangers-new-jersey-devils-2026-12-22": {
   "p": 0.4021,
   "at": "2026-12-22T14:49:49Z"
  },
  "ottawa-senators-buffalo-sabres-2026-12-14": {
   "p": 0.5941,
   "at": null
  },
  "ottawa-senators-chicago-blackhawks-2026-12-18": {
   "p": 0.7281,
   "at": null
  },
  "ottawa-senators-dallas-stars-2026-12-29": {
   "p": 0.523,
   "at": "2026-12-29T05:30:38Z"
  },
  "ottawa-senators-edmonton-oilers-2026-12-12": {
   "p": 0.5247,
   "at": null
  },
  "ottawa-senators-pittsburgh-penguins-2026-12-31": {
   "p": 0.641,
   "at": "2026-12-31T06:00:59Z"
  },
  "philadelphia-flyers-calgary-flames-2026-12-11": {
   "p": 0.628,
   "at": null
  },
  "philadelphia-flyers-columbus-blue-jackets-2026-12-21": {
   "p": 0.4666,
   "at": null
  },
  "philadelphia-flyers-detroit-red-wings-2026-12-18": {
   "p": 0.6202,
   "at": null
  },
  "philadelphia-flyers-florida-panthers-2026-12-14": {
   "p": 0.4435,
   "at": null
  },
  "philadelphia-flyers-new-york-rangers-2026-12-16": {
   "p": 0.5771,
   "at": null
  },
  "pittsburgh-penguins-buffalo-sabres-2026-12-22": {
   "p": 0.4767,
   "at": "2026-12-22T14:49:49Z"
  },
  "pittsburgh-penguins-carolina-hurricanes-2026-12-29": {
   "p": 0.3925,
   "at": "2026-12-29T05:30:38Z"
  },
  "pittsburgh-penguins-los-angeles-kings-2026-12-17": {
   "p": 0.546,
   "at": null
  },
  "pittsburgh-penguins-minnesota-wild-2027-01-01": {
   "p": 0.3421,
   "at": "2027-01-01T05:00:46Z"
  },
  "pittsburgh-penguins-seattle-kraken-2026-12-18": {
   "p": 0.5589,
   "at": null
  },
  "pittsburgh-penguins-tampa-bay-lightning-2026-12-15": {
   "p": 0.4446,
   "at": null
  },
  "san-jose-sharks-los-angeles-kings-2026-12-11": {
   "p": 0.4387,
   "at": null
  },
  "san-jose-sharks-philadelphia-flyers-2027-01-01": {
   "p": 0.5041,
   "at": "2027-01-01T05:00:46Z"
  },
  "san-jose-sharks-toronto-maple-leafs-2027-01-02": {
   "p": 0.4722,
   "at": "2027-01-02T02:00:43Z"
  },
  "san-jose-sharks-vancouver-canucks-2026-12-14": {
   "p": 0.625,
   "at": null
  },
  "san-jose-sharks-vegas-golden-knights-2026-12-26": {
   "p": 0.4284,
   "at": "2026-12-26T00:01:38Z"
  },
  "seattle-kraken-nashville-predators-2026-12-12": {
   "p": 0.471,
   "at": null
  },
  "seattle-kraken-new-york-islanders-2027-01-02": {
   "p": 0.4833,
   "at": "2027-01-02T02:00:43Z"
  },
  "seattle-kraken-philadelphia-flyers-2026-12-29": {
   "p": 0.5005,
   "at": "2026-12-29T05:30:38Z"
  },
  "seattle-kraken-san-jose-sharks-2026-12-22": {
   "p": 0.5619,
   "at": "2026-12-22T14:49:49Z"
  },
  "st-louis-blues-new-york-rangers-2026-12-27": {
   "p": 0.555,
   "at": "2026-12-27T18:36:29Z"
  },
  "st-louis-blues-tampa-bay-lightning-2026-12-13": {
   "p": 0.5056,
   "at": null
  },
  "st-louis-blues-winnipeg-jets-2026-12-15": {
   "p": 0.5471,
   "at": null
  },
  "tampa-bay-lightning-buffalo-sabres-2027-01-02": {
   "p": 0.5194,
   "at": "2027-01-02T02:00:43Z"
  },
  "tampa-bay-lightning-calgary-flames-2026-12-17": {
   "p": 0.6645,
   "at": null
  },
  "tampa-bay-lightning-montreal-canadiens-2026-12-31": {
   "p": 0.5384,
   "at": "2026-12-31T06:00:59Z"
  },
  "tampa-bay-lightning-nashville-predators-2026-12-29": {
   "p": 0.5541,
   "at": "2026-12-29T05:30:38Z"
  },
  "tampa-bay-lightning-pittsburgh-penguins-2026-12-12": {
   "p": 0.6247,
   "at": null
  },
  "tampa-bay-lightning-st-louis-blues-2026-12-22": {
   "p": 0.6343,
   "at": "2026-12-22T14:49:49Z"
  },
  "toronto-maple-leafs-anaheim-ducks-2026-12-13": {
   "p": 0.5118,
   "at": null
  },
  "toronto-maple-leafs-tampa-bay-lightning-2026-12-19": {
   "p": 0.4233,
   "at": null
  },
  "toronto-maple-leafs-vegas-golden-knights-2026-12-12": {
   "p": 0.43,
   "at": null
  },
  "toronto-maple-leafs-washington-capitals-2026-12-21": {
   "p": 0.4303,
   "at": null
  },
  "utah-mammoth-carolina-hurricanes-2026-12-17": {
   "p": 0.3633,
   "at": null
  },
  "utah-mammoth-colorado-avalanche-2026-12-31": {
   "p": 0.4073,
   "at": "2026-12-31T06:00:59Z"
  },
  "utah-mammoth-new-jersey-devils-2026-12-29": {
   "p": 0.4428,
   "at": "2026-12-29T05:30:38Z"
  },
  "utah-mammoth-new-york-islanders-2026-12-15": {
   "p": 0.4938,
   "at": null
  },
  "utah-mammoth-vancouver-canucks-2027-01-02": {
   "p": 0.7092,
   "at": "2027-01-02T02:00:43Z"
  },
  "vancouver-canucks-los-angeles-kings-2026-12-28": {
   "p": 0.3646,
   "at": "2026-12-28T04:00:47Z"
  },
  "vancouver-canucks-san-jose-sharks-2026-12-19": {
   "p": 0.4238,
   "at": null
  },
  "vancouver-canucks-seattle-kraken-2026-12-30": {
   "p": 0.4773,
   "at": "2026-12-30T06:00:50Z"
  },
  "vancouver-canucks-utah-mammoth-2026-12-21": {
   "p": 0.3315,
   "at": null
  },
  "vegas-golden-knights-carolina-hurricanes-2026-12-21": {
   "p": 0.3873,
   "at": null
  },
  "vegas-golden-knights-colorado-avalanche-2027-01-02": {
   "p": 0.4389,
   "at": "2027-01-02T02:00:43Z"
  },
  "vegas-golden-knights-new-york-islanders-2026-12-18": {
   "p": 0.5909,
   "at": null
  },
  "vegas-golden-knights-san-jose-sharks-2026-12-16": {
   "p": 0.6641,
   "at": null
  },
  "vegas-golden-knights-st-louis-blues-2026-12-31": {
   "p": 0.5509,
   "at": "2026-12-31T06:00:59Z"
  },
  "washington-capitals-columbus-blue-jackets-2026-12-26": {
   "p": 0.5929,
   "at": "2026-12-26T00:01:38Z"
  },
  "washington-capitals-detroit-red-wings-2026-12-17": {
   "p": 0.6423,
   "at": null
  },
  "washington-capitals-edmonton-oilers-2026-12-28": {
   "p": 0.5536,
   "at": "2026-12-28T04:00:47Z"
  },
  "washington-capitals-ottawa-senators-2027-01-02": {
   "p": 0.5291,
   "at": "2027-01-02T02:00:43Z"
  },
  "washington-capitals-st-louis-blues-2026-12-19": {
   "p": 0.5706,
   "at": null
  },
  "winnipeg-jets-calgary-flames-2027-01-02": {
   "p": 0.6026,
   "at": "2027-01-02T02:00:43Z"
  },
  "winnipeg-jets-dallas-stars-2026-12-19": {
   "p": 0.4611,
   "at": null
  },
  "winnipeg-jets-dallas-stars-2026-12-20": {
   "p": 0.474,
   "at": null
  },
  "winnipeg-jets-san-jose-sharks-2026-12-28": {
   "p": 0.6124,
   "at": "2026-12-28T04:00:47Z"
  }
 }
};
