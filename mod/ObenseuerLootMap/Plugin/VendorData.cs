using System.Collections.Generic;
using Newtonsoft.Json.Linq;

namespace ObenseuerLootMap;

public class VendorData
{
	public string n;

	public string o;

	public float x;

	public float y;

	public float z;

	public string t;

	public List<int> i;

	public List<string> pk;

	public int b;

	public List<string> ba;

	public List<string> bf;

	public int bs;

	public int mk;

	public int rm;
		public int sr;   // the shop pays you in Real Money
		public int br;   // you pay the shop in Real Money

	public List<int> fs;

	public JToken fb;

	public List<List<int>> h;

	public float sm;

	public float bm;

	public int fp;

	public Dictionary<string, List<int>> dp;   // single items taken from a pack: itemId -> [packId, how many in a pack]
}
