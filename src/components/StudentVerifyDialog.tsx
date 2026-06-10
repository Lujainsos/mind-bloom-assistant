import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { GraduationCap, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";

const STUDENT_DOMAIN_RE = /\.(edu|ac)\.[a-z]{2,3}$|\.edu$/i;

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  onVerified: () => void;
}

const StudentVerifyDialog = ({ open, onOpenChange, onVerified }: Props) => {
  const { toast } = useToast();
  const [step, setStep] = useState<"email" | "code">("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);

  const sendCode = async () => {
    const trimmed = email.trim();
    if (!STUDENT_DOMAIN_RE.test(trimmed)) {
      toast({
        title: "Not a valid student email",
        description: "Please use a school email ending in .edu, .ac.uk, .edu.tr, etc.",
        variant: "destructive",
      });
      return;
    }
    setLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke("verify-student-email", {
        body: { action: "send", email: trimmed },
      });
      if (error || data?.error) throw new Error(data?.error || error?.message);
      toast({ title: "Code sent", description: "Check your student email for a 6-digit code." });
      setStep("code");
      setResendCooldown(60);
      const iv = setInterval(() => {
        setResendCooldown((s) => {
          if (s <= 1) { clearInterval(iv); return 0; }
          return s - 1;
        });
      }, 1000);
    } catch (e: any) {
      toast({ title: "Could not send code", description: e.message || "Please use a valid student email (.edu, .ac.uk, .edu.tr).", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const confirm = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke("verify-student-email", {
        body: { action: "confirm", email: email.trim(), code: code.trim() },
      });
      if (error || data?.error) throw new Error(data?.error || error?.message);
      onVerified();
      setStep("email");
      setEmail("");
      setCode("");
    } catch (e: any) {
      toast({ title: "Verification failed", description: e.message || "Invalid or expired code.", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <GraduationCap className="h-5 w-5 text-primary" />
            Verify your student status
          </DialogTitle>
          <DialogDescription>
            Enter your school email to unlock the Student plan. We'll send you a 6-digit code.
          </DialogDescription>
        </DialogHeader>
        {step === "email" ? (
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="student-email">Student email</Label>
              <Input
                id="student-email"
                type="email"
                placeholder="you@university.edu"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={loading}
              />
            </div>
            <Button onClick={sendCode} disabled={loading || !email.trim()} className="w-full">
              {loading ? <><Loader2 className="h-4 w-4 animate-spin mr-2" /> Sending...</> : "Send code"}
            </Button>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="student-code">6-digit code</Label>
              <Input
                id="student-code"
                inputMode="numeric"
                maxLength={6}
                placeholder="123456"
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
                disabled={loading}
              />
            </div>
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setStep("email")} disabled={loading} className="flex-1">
                Back
              </Button>
              <Button onClick={confirm} disabled={loading || code.length !== 6} className="flex-1">
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Verify"}
              </Button>
            </div>
            <div className="text-center">
              <Button
                variant="ghost"
                size="sm"
                onClick={sendCode}
                disabled={loading || resendCooldown > 0}
              >
                {resendCooldown > 0
                  ? `Resend code in ${resendCooldown}s`
                  : "Didn't get it? Resend code"}
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default StudentVerifyDialog;
