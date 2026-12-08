using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Net;
using System.Net.Sockets;
using System.Text;
using System.Threading;
using UnityEngine;

/// <summary>
/// Live link for the Loot Map website: a tiny read-only server on 127.0.0.1 (this computer only, never the network)
/// that reports the scene you are in, where you stand and the game clock. The website reads it to show "you are here",
/// walking times and which shops are open. It never changes anything in the game and sends nothing to the internet.
/// The game's own objects are only touched on the main thread (Tick); the server thread just hands out the last snapshot.
/// </summary>
internal static class LiveServer
{
	private static TcpListener listener;
	private static Thread thread;
	private static volatile string snapshot = "{\"v\":1,\"inGame\":false}";
	private static volatile bool running;
	private static float nextTick;
	private static string[] allowed = new string[0];
	internal static BepInEx.Logging.ManualLogSource Log;
	internal static int Port;
	internal static bool Enabled;
	// What you carry and your skill levels, for the website's "What can I craft now" and "Your skills" pages.
	// Built on the main thread, and only while the website is asking for it (it asked in the last 10 seconds).
	internal static Func<string> StateBuilder;
	private static volatile string state = "{\"v\":1,\"ready\":false}";
	private static volatile int stateAsked = int.MinValue;
	private static float nextState;

	internal static void Start(bool enabled, int port, string origins)
	{
		Enabled = enabled; Port = port;
		var list = new List<string>();
		foreach (string o in (origins ?? "").Split(','))
		{
			string t = o.Trim().TrimEnd('/');
			if (t.Length > 0) list.Add(t.ToLowerInvariant());
		}
		allowed = list.ToArray();
		if (!enabled || running) return;
		try
		{
			listener = new TcpListener(IPAddress.Loopback, port);
			listener.Start();
			running = true;
			thread = new Thread(Loop) { IsBackground = true, Name = "LootMapLive" };
			thread.Start();
			if (Log != null) Log.LogInfo("Live link: listening on 127.0.0.1:" + port + " (this computer only).");
		}
		catch (Exception e)
		{
			running = false;
			if (Log != null) Log.LogWarning("Live link could not start on port " + port + ": " + e.Message);
		}
	}

	internal static void Stop()
	{
		running = false;
		try { if (listener != null) listener.Stop(); } catch (Exception) { }
		listener = null;
	}

	// Main thread, a few times a second.
	internal static void Tick(string scene)
	{
		if (!running || Time.unscaledTime < nextTick) return;
		nextTick = Time.unscaledTime + 0.2f;
		try
		{
			Camera cam = Camera.main;
			if (scene == null || cam == null) { snapshot = "{\"v\":1,\"inGame\":false}"; return; }
			Vector3 p = cam.transform.position;
			var sb = new StringBuilder(256);
			CultureInfo c = CultureInfo.InvariantCulture;
			sb.Append("{\"v\":1,\"inGame\":true,\"scene\":\"").Append(Esc(scene)).Append('"');
			sb.Append(",\"x\":").Append(p.x.ToString("0.00", c)).Append(",\"y\":").Append((p.y - 1.6f).ToString("0.00", c)).Append(",\"z\":").Append(p.z.ToString("0.00", c));
			sb.Append(",\"yaw\":").Append(cam.transform.eulerAngles.y.ToString("0", c));
			try
			{
				if (TimeOfDayAzure.instance != null)
				{
					TimeAndDay t = TimeOfDayAzure.instance.currentTimeAndDay;
					sb.Append(",\"h\":").Append(t.hours.ToString("0", c)).Append(",\"m\":").Append(t.minutes.ToString("0", c))
					  .Append(",\"weekDay\":").Append(t.weekDay.ToString(c)).Append(",\"day\":").Append(t.currentDay.ToString(c));
				}
			}
			catch (Exception) { }
			sb.Append(",\"paused\":").Append(Time.timeScale <= 0f ? "true" : "false");
			sb.Append('}');
			snapshot = sb.ToString();
			if (StateBuilder != null && unchecked(Environment.TickCount - stateAsked) < 10000 && Time.unscaledTime >= nextState)
			{
				nextState = Time.unscaledTime + 2.5f;
				try { state = StateBuilder(); } catch (Exception) { }
			}
		}
		catch (Exception) { }
	}

	private static string Esc(string s) { return s.Replace("\\", "\\\\").Replace("\"", "\\\""); }

	private static void Loop()
	{
		while (running)
		{
			try
			{
				TcpClient cl = listener.AcceptTcpClient();
				ThreadPool.QueueUserWorkItem(_ => Serve(cl));
			}
			catch (Exception) { if (!running) break; Thread.Sleep(50); }
		}
	}

	private static void Serve(TcpClient cl)
	{
		try
		{
			cl.ReceiveTimeout = 2000; cl.SendTimeout = 2000;
			using (cl)
			{
				var rd = new StreamReader(cl.GetStream(), Encoding.ASCII);
				string line = rd.ReadLine();
				if (string.IsNullOrEmpty(line)) return;
				string origin = null, h;
				while (!string.IsNullOrEmpty(h = rd.ReadLine()))
					if (h.StartsWith("Origin:", StringComparison.OrdinalIgnoreCase)) origin = h.Substring(7).Trim();
				string[] parts = line.Split(' ');
				string method = parts[0], path = parts.Length > 1 ? parts[1] : "/";
				int q = path.IndexOf('?'); if (q >= 0) path = path.Substring(0, q);
				string cors = "";
				if (origin != null)
				{
					string o = origin.TrimEnd('/').ToLowerInvariant();
					bool ok = o == "null" && Array.IndexOf(allowed, "null") >= 0;
					foreach (string a in allowed) if (o == a || o.StartsWith(a + ":")) ok = true;
					if (!ok) { Write(cl, "403 Forbidden", "text/plain", "origin not allowed", ""); return; }
					cors = "Access-Control-Allow-Origin: " + origin + "\r\nVary: Origin\r\nAccess-Control-Allow-Private-Network: true\r\nAccess-Control-Allow-Methods: GET, OPTIONS\r\nAccess-Control-Allow-Headers: *\r\nAccess-Control-Max-Age: 600\r\n";
				}
				if (method == "OPTIONS") { Write(cl, "204 No Content", "text/plain", "", cors); return; }
				if (method != "GET") { Write(cl, "405 Method Not Allowed", "text/plain", "GET only", cors); return; }
				if (path == "/live") Write(cl, "200 OK", "application/json", snapshot, cors);
				else if (path == "/state") { stateAsked = Environment.TickCount; Write(cl, "200 OK", "application/json", state, cors); }
				else if (path == "/ping") Write(cl, "200 OK", "application/json", "{\"v\":1,\"app\":\"lootmap\"}", cors);
				else Write(cl, "404 Not Found", "text/plain", "not found", cors);
			}
		}
		catch (Exception) { }
	}

	private static void Write(TcpClient cl, string status, string type, string body, string extra)
	{
		byte[] b = Encoding.UTF8.GetBytes(body);
		string head = "HTTP/1.1 " + status + "\r\nContent-Type: " + type + "; charset=utf-8\r\nContent-Length: " + b.Length + "\r\nCache-Control: no-store\r\n" + extra + "Connection: close\r\n\r\n";
		byte[] hb = Encoding.ASCII.GetBytes(head);
		Stream s = cl.GetStream();
		s.Write(hb, 0, hb.Length); s.Write(b, 0, b.Length); s.Flush();
	}
}
