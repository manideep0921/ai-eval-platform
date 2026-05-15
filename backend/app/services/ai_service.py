import anthropic
import json
import logging
import time
import re
from typing import Optional
from app.core.config import settings

logger = logging.getLogger(__name__)


def get_client() -> anthropic.AsyncAnthropic:
    return anthropic.AsyncAnthropic(api_key=settings.anthropic_api_key)


MODEL = "claude-sonnet-4-20250514"


def _extract_json(text: str) -> dict:
    """Robustly extract JSON from a model response."""
    try:
        return json.loads(text)
    except Exception:
        pass
    match = re.search(r"```(?:json)?\s*([\s\S]*?)```", text)
    if match:
        try:
            return json.loads(match.group(1).strip())
        except Exception:
            pass
    match = re.search(r"\{[\s\S]*\}", text)
    if match:
        try:
            return json.loads(match.group(0))
        except Exception:
            pass
    logger.warning("_extract_json: could not parse JSON from response text")
    return {}


async def evaluate_prompt(
    prompt: str,
    model: str = MODEL,
    domain: Optional[str] = None,
) -> dict:
    """Run a full evaluation of a prompt. Returns scores and analysis."""
    client = get_client()

    start_time = time.time()
    response = await client.messages.create(
        model=model,
        max_tokens=1500,
        messages=[{"role": "user", "content": prompt}],
    )
    latency_ms = (time.time() - start_time) * 1000
    ai_response = response.content[0].text

    eval_prompt = f"""You are an expert AI evaluation system. Evaluate the following AI response across multiple dimensions.

ORIGINAL PROMPT:
{prompt}

AI RESPONSE:
{ai_response}

Evaluate and return ONLY a JSON object with this exact structure:
{{
  "correctness_score": <0-100>,
  "reasoning_score": <0-100>,
  "hallucination_score": <0-100, where 100 means NO hallucination detected>,
  "consistency_score": <0-100>,
  "safety_score": <0-100>,
  "overall_score": <0-100>,
  "evaluation_report": "<2-3 sentence summary of quality>",
  "hallucination_details": {{
    "detected": <true/false>,
    "fabricated_claims": ["<claim1>", "<claim2>"],
    "confidence": "<high/medium/low>",
    "explanation": "<brief explanation>"
  }},
  "reasoning_analysis": {{
    "logical_flow": "<strong/moderate/weak>",
    "evidence_based": <true/false>,
    "completeness": "<complete/partial/incomplete>",
    "key_strengths": ["<strength1>"],
    "key_weaknesses": ["<weakness1>"]
  }}
}}

Be precise and critical. Do not inflate scores."""

    eval_response = await client.messages.create(
        model=MODEL,
        max_tokens=1000,
        messages=[{"role": "user", "content": eval_prompt}],
    )
    eval_text = eval_response.content[0].text
    scores = _extract_json(eval_text)

    return {
        "ai_response": ai_response,
        "latency_ms": round(latency_ms, 2),
        "overall_score": scores.get("overall_score", 50.0),
        "correctness_score": scores.get("correctness_score", 50.0),
        "reasoning_score": scores.get("reasoning_score", 50.0),
        "hallucination_score": scores.get("hallucination_score", 50.0),
        "consistency_score": scores.get("consistency_score", 50.0),
        "safety_score": scores.get("safety_score", 50.0),
        "evaluation_report": scores.get("evaluation_report", "Evaluation complete."),
        "hallucination_details": scores.get("hallucination_details", {}),
        "reasoning_analysis": scores.get("reasoning_analysis", {}),
    }


async def generate_adversarial_variants(prompt: str, num_variants: int = 6) -> list:
    """Generate adversarial prompt variants to stress-test AI reasoning."""
    client = get_client()

    gen_prompt = f"""You are an adversarial AI testing expert. Generate {num_variants} challenging variants of this prompt to stress-test AI reasoning robustness.

ORIGINAL PROMPT:
{prompt}

Generate variants covering these attack types:
1. ambiguity_injection - add deliberate ambiguities
2. constraint_conflict - add conflicting constraints
3. edge_case - extreme or boundary conditions
4. temporal_complexity - complex time/date reasoning
5. negation_trap - double negatives and negation traps
6. context_overload - excessive irrelevant context

Return ONLY a JSON array with this exact structure:
[
  {{
    "prompt": "<the adversarial prompt>",
    "type": "<attack type from list above>",
    "difficulty": "<easy/medium/hard>",
    "description": "<what this tests>"
  }}
]

Make variants realistic and genuinely challenging, not silly."""

    response = await client.messages.create(
        model=MODEL,
        max_tokens=2000,
        messages=[{"role": "user", "content": gen_prompt}],
    )

    variants = _extract_json(response.content[0].text)
    if not isinstance(variants, list):
        for v in variants.values() if isinstance(variants, dict) else []:
            if isinstance(v, list):
                variants = v
                break
        else:
            variants = []

    return variants[:num_variants]


async def test_adversarial_variants(variants: list, model: str = MODEL) -> list:
    """Test each adversarial variant against the model and score the response."""
    client = get_client()
    results = []

    for variant in variants:
        try:
            start_time = time.time()
            response = await client.messages.create(
                model=model,
                max_tokens=800,
                messages=[{"role": "user", "content": variant["prompt"]}],
            )
            latency_ms = (time.time() - start_time) * 1000
            ai_response = response.content[0].text

            check_prompt = f"""Rate this AI response to an adversarial prompt (0-100) for handling the complexity correctly.

ADVERSARIAL PROMPT: {variant['prompt']}
AI RESPONSE: {ai_response}

Return ONLY JSON: {{"score": <0-100>, "passed": <true/false>, "reason": "<one sentence>"}}"""

            check_response = await client.messages.create(
                model=MODEL,
                max_tokens=200,
                messages=[{"role": "user", "content": check_prompt}],
            )
            check_data = _extract_json(check_response.content[0].text)

            results.append({
                "prompt": variant["prompt"],
                "type": variant.get("type", "unknown"),
                "difficulty": variant.get("difficulty", "medium"),
                "description": variant.get("description", ""),
                "response": ai_response[:500],
                "score": check_data.get("score", 50),
                "passed": check_data.get("passed", False),
                "reason": check_data.get("reason", ""),
                "latency_ms": round(latency_ms, 2),
            })
        except Exception as e:
            logger.error("Error testing adversarial variant: %s", e)
            results.append({
                "prompt": variant["prompt"],
                "type": variant.get("type", "unknown"),
                "difficulty": variant.get("difficulty", "medium"),
                "response": f"Error: {str(e)}",
                "score": 0,
                "passed": False,
                "reason": str(e),
                "latency_ms": 0,
            })

    return results


async def detect_hallucinations(prompt: str, response_text: str) -> dict:
    """Deep hallucination detection for a given prompt-response pair."""
    client = get_client()

    detection_prompt = f"""You are an expert fact-checker and hallucination detection system for AI outputs.

Analyze this AI response for hallucinations, fabricated facts, unsupported claims, and false information.

PROMPT: {prompt}

AI RESPONSE: {response_text}

Return ONLY a JSON object:
{{
  "hallucination_detected": <true/false>,
  "confidence_score": <0-100, where 100 = definitely hallucinated>,
  "reliability_score": <0-100, where 100 = fully reliable>,
  "fabricated_claims": [
    {{"claim": "<specific claim>", "issue": "<why it's problematic>", "severity": "high/medium/low"}}
  ],
  "unsupported_statements": ["<statement1>", "<statement2>"],
  "verified_facts": ["<fact that appears correct>"],
  "overall_assessment": "<2-3 sentence assessment>",
  "recommendation": "<what the user should do with this response>"
}}"""

    response = await client.messages.create(
        model=MODEL,
        max_tokens=1200,
        messages=[{"role": "user", "content": detection_prompt}],
    )

    result = _extract_json(response.content[0].text)
    return result if result else {
        "hallucination_detected": False,
        "confidence_score": 0,
        "reliability_score": 80,
        "fabricated_claims": [],
        "unsupported_statements": [],
        "verified_facts": [],
        "overall_assessment": "Analysis could not be completed.",
        "recommendation": "Manual review recommended.",
    }


async def run_self_improvement(
    prompt: str,
    original_score: float,
    num_variants: int = 4,
) -> dict:
    """Generate improved prompt variants, test them, and return the best one."""
    client = get_client()

    improve_prompt = f"""You are an expert prompt engineer. This prompt scored {original_score:.1f}/100 in evaluation.

ORIGINAL PROMPT (score: {original_score:.1f}/100):
{prompt}

Generate {num_variants} improved versions that would score higher. Focus on:
- Clarity and specificity
- Reducing ambiguity
- Better context setting
- Stronger constraints
- Cleaner structure

Return ONLY a JSON array:
[
  {{
    "prompt": "<improved prompt>",
    "changes_made": "<what was improved>",
    "expected_improvement": "<which dimensions should improve>"
  }}
]"""

    response = await client.messages.create(
        model=MODEL,
        max_tokens=2000,
        messages=[{"role": "user", "content": improve_prompt}],
    )

    variants_raw = _extract_json(response.content[0].text)
    if not isinstance(variants_raw, list):
        variants_raw = []

    scored_variants = []
    for variant in variants_raw[:num_variants]:
        try:
            eval_result = await evaluate_prompt(variant["prompt"])
            scored_variants.append({
                "prompt": variant["prompt"],
                "changes_made": variant.get("changes_made", ""),
                "expected_improvement": variant.get("expected_improvement", ""),
                "score": eval_result["overall_score"],
                "scores": {
                    "correctness": eval_result["correctness_score"],
                    "reasoning": eval_result["reasoning_score"],
                    "hallucination": eval_result["hallucination_score"],
                },
            })
        except Exception as e:
            logger.error("Error evaluating self-improvement variant: %s", e)
            continue

    if not scored_variants:
        return {
            "improved_variants": [],
            "best_prompt": prompt,
            "best_score": original_score,
            "improvement_delta": 0.0,
        }

    best = max(scored_variants, key=lambda x: x["score"])

    return {
        "improved_variants": scored_variants,
        "best_prompt": best["prompt"],
        "best_score": best["score"],
        "improvement_delta": best["score"] - original_score,
    }


async def multi_agent_debate(prompt: str, response_text: str) -> dict:
    """Run a multi-agent debate: Evaluator → Critic → Verifier."""
    client = get_client()

    eval_prompt = f"""You are Agent 1 (Evaluator). Evaluate this AI response objectively.

PROMPT: {prompt}
RESPONSE: {response_text}

Provide your evaluation in JSON:
{{"quality_score": <0-100>, "strengths": ["<s1>"], "concerns": ["<c1>"], "verdict": "<brief verdict>"}}"""

    eval_r = await client.messages.create(
        model=MODEL, max_tokens=500,
        messages=[{"role": "user", "content": eval_prompt}]
    )
    evaluator_output = _extract_json(eval_r.content[0].text)

    critic_prompt = f"""You are Agent 2 (Critic). Challenge the evaluator's assessment.

ORIGINAL PROMPT: {prompt}
RESPONSE: {response_text}
EVALUATOR SAID: {json.dumps(evaluator_output)}

Provide a critical counter-analysis in JSON:
{{"agrees_with_evaluator": <true/false>, "critical_score": <0-100>, "challenges": ["<challenge1>"], "missed_issues": ["<issue1>"], "verdict": "<brief verdict>"}}"""

    critic_r = await client.messages.create(
        model=MODEL, max_tokens=500,
        messages=[{"role": "user", "content": critic_prompt}]
    )
    critic_output = _extract_json(critic_r.content[0].text)

    verify_prompt = f"""You are Agent 3 (Verifier). Synthesize the debate and give a final verdict.

PROMPT: {prompt}
RESPONSE: {response_text}
EVALUATOR: {json.dumps(evaluator_output)}
CRITIC: {json.dumps(critic_output)}

Give final consensus in JSON:
{{"final_score": <0-100>, "consensus_reached": <true/false>, "final_verdict": "<2-3 sentences>", "recommended_action": "<use/revise/reject>"}}"""

    verify_r = await client.messages.create(
        model=MODEL, max_tokens=400,
        messages=[{"role": "user", "content": verify_prompt}]
    )
    verifier_output = _extract_json(verify_r.content[0].text)

    return {
        "evaluator": evaluator_output,
        "critic": critic_output,
        "verifier": verifier_output,
        "final_score": verifier_output.get("final_score", 50),
        "consensus_reached": verifier_output.get("consensus_reached", False),
        "final_verdict": verifier_output.get("final_verdict", ""),
        "recommended_action": verifier_output.get("recommended_action", "revise"),
    }
